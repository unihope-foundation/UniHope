"use client";

import React, { useCallback, useRef, useState } from "react";
import { useConvex, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  Upload,
  FolderUp,
  X,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  Pause,
  Play,
  Ban,
  Loader2,
  CopyCheck,
} from "lucide-react";
import {
  ALLOWED_GALLERY_MIME_TYPES,
  MAX_GALLERY_IMAGE_BYTES,
  detectImageMagicBytes,
  extractAlbumFromRelativePath,
  inferCategoryFromAlbum,
} from "@/convex/lib/galleryValidation";
import { useAdminToast } from "@/components/admin/admin-utils";

interface QueuedFile {
  id: string;
  file: File;
  previewUrl: string;
  originalFilename: string;
  albumName: string;
  category: string;
  title: string;
  altText: string;
  contentHash: string;
  isDuplicate: boolean;
  status: "ready" | "uploading" | "done" | "skipped" | "error" | "cancelled";
  progress: number;
  error?: string;
}

interface GalleryUploadModalProps {
  open: boolean;
  initialMode?: "files" | "folder";
  onClose: () => void;
  defaultSortOrder: number;
}

const UPLOAD_CONCURRENCY = 3;

function cleanTitleFromFilename(name: string): string {
  return name
    .replace(/\.[^/.]+$/, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function GalleryUploadModal({
  open,
  initialMode = "files",
  onClose,
  defaultSortOrder,
}: GalleryUploadModalProps) {
  const { showToast } = useAdminToast();
  const convex = useConvex();
  const generateUploadUrl = useMutation(api.gallery.generateUploadUrl);
  const saveImage = useMutation(api.gallery.saveImage);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const pausedRef = useRef(false);
  const cancelledRef = useRef(false);

  const [queue, setQueue] = useState<QueuedFile[]>([]);
  const [totalDetected, setTotalDetected] = useState(0);
  const [invalidFiles, setInvalidFiles] = useState<string[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [scanning, setScanning] = useState(false);

  const [description, setDescription] = useState("");
  const [sortOrder, setSortOrder] = useState<number>(defaultSortOrder);
  const [isPublished, setIsPublished] = useState(true);
  const [duplicatePolicy, setDuplicatePolicy] = useState<"skip" | "replace">(
    "skip",
  );
  const [confirmReplaceDuplicates, setConfirmReplaceDuplicates] =
    useState(false);

  const [isUploading, setIsUploading] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [currentFileLabel, setCurrentFileLabel] = useState<string | null>(null);
  const [completedSummary, setCompletedSummary] = useState<{
    uploaded: number;
    skipped: number;
    failed: number;
    cancelled: number;
  } | null>(null);

  const processSelectedFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files);
      if (list.length === 0) return;

      setScanning(true);
      setCompletedSummary(null);
      setTotalDetected((prev) => prev + list.length);

      const newErrors: string[] = [];
      const prepared: QueuedFile[] = [];

      for (const file of list) {
        const mime = (file.type || "").toLowerCase();
        if (!(ALLOWED_GALLERY_MIME_TYPES as readonly string[]).includes(mime)) {
          newErrors.push(
            `${file.name}: Unsupported format (${mime || "non-image"}). Allowed: JPEG, JPG, PNG, WEBP.`,
          );
          continue;
        }
        if (file.size <= 0 || file.size > MAX_GALLERY_IMAGE_BYTES) {
          newErrors.push(
            `${file.name}: File size (${(file.size / (1024 * 1024)).toFixed(2)} MB) exceeds 5 MB limit.`,
          );
          continue;
        }

        const buffer = await file.arrayBuffer();
        const magicMime = detectImageMagicBytes(new Uint8Array(buffer));
        if (!magicMime) {
          newErrors.push(
            `${file.name}: File content does not match a valid JPEG, PNG, or WEBP image.`,
          );
          continue;
        }

        const contentHash = await computeSha256Hex(buffer);
        const relPath =
          (file as File & { webkitRelativePath?: string }).webkitRelativePath ||
          file.name;
        const albumName = extractAlbumFromRelativePath(
          relPath,
          "General Activities",
        );
        const category = inferCategoryFromAlbum(albumName);
        const cleanTitle = cleanTitleFromFilename(file.name) || "UNIHOPE Moment";

        prepared.push({
          id: `${contentHash.slice(0, 12)}-${Math.random().toString(36).slice(2, 7)}`,
          file,
          previewUrl: URL.createObjectURL(file),
          originalFilename: file.name,
          albumName,
          category,
          title: cleanTitle,
          altText: `UNIHOPE Foundation — ${albumName} — ${cleanTitle}`,
          contentHash,
          isDuplicate: false,
          status: "ready",
          progress: 0,
        });
      }

      if (prepared.length > 0) {
        try {
          const hashes = prepared.map((p) => p.contentHash);
          const dupMatches = await convex.query(
            api.gallery.checkDuplicateHashes,
            { hashes },
          );
          const dupSet = new Set(dupMatches.map((d) => d.contentHash));
          for (const item of prepared) {
            if (dupSet.has(item.contentHash)) {
              item.isDuplicate = true;
            }
          }
        } catch {
          // Non-fatal: saveImage still enforces server-side duplicate check
        }
      }

      setInvalidFiles((prev) => [...prev, ...newErrors]);
      if (prepared.length > 0) {
        setQueue((prev) => [...prev, ...prepared]);
      }
      setScanning(false);
    },
    [convex],
  );

  if (!open) return null;

  const removeQueued = (id: string) => {
    setQueue((prev) => {
      const target = prev.find((q) => q.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((q) => q.id !== id);
    });
  };

  const uploadOne = async (
    item: QueuedFile,
    orderIndex: number,
  ): Promise<"done" | "skipped" | "error"> => {
    if (item.isDuplicate && duplicatePolicy === "skip") {
      setQueue((prev) =>
        prev.map((q) =>
          q.id === item.id ? { ...q, status: "skipped", progress: 100 } : q,
        ),
      );
      return "skipped";
    }

    setCurrentFileLabel(`${item.albumName} / ${item.originalFilename}`);
    setQueue((prev) =>
      prev.map((q) =>
        q.id === item.id
          ? { ...q, status: "uploading", progress: 20, error: undefined }
          : q,
      ),
    );

    try {
      const postUrl = await generateUploadUrl({});
      if (cancelledRef.current) throw new Error("Cancelled by user");

      setQueue((prev) =>
        prev.map((q) => (q.id === item.id ? { ...q, progress: 55 } : q)),
      );

      const uploadRes = await fetch(postUrl, {
        method: "POST",
        headers: { "Content-Type": item.file.type },
        body: item.file,
      });

      if (!uploadRes.ok) {
        throw new Error(`Storage upload failed (${uploadRes.status})`);
      }

      const { storageId } = (await uploadRes.json()) as {
        storageId: Id<"_storage">;
      };

      setQueue((prev) =>
        prev.map((q) => (q.id === item.id ? { ...q, progress: 85 } : q)),
      );

      const res = await saveImage({
        storageId,
        originalFilename: item.originalFilename,
        title: item.title.trim() || "UNIHOPE Moment",
        description: description.trim() || undefined,
        albumName: item.albumName,
        category: item.category,
        altText: item.altText.trim() || item.title.trim(),
        sortOrder: sortOrder + orderIndex,
        isPublished,
        contentHash: item.contentHash,
        duplicateMode:
          duplicatePolicy === "replace" && confirmReplaceDuplicates
            ? "replace"
            : "skip",
      });

      const finalStatus =
        res.status === "skipped_duplicate" ? "skipped" : "done";

      setQueue((prev) =>
        prev.map((q) =>
          q.id === item.id ? { ...q, status: finalStatus, progress: 100 } : q,
        ),
      );
      return finalStatus === "skipped" ? "skipped" : "done";
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed.";
      const isCancel = cancelledRef.current && msg.includes("Cancelled");
      setQueue((prev) =>
        prev.map((q) =>
          q.id === item.id
            ? {
                ...q,
                status: isCancel ? "cancelled" : "error",
                error: isCancel ? undefined : msg,
              }
            : q,
        ),
      );
      return "error";
    }
  };

  const runBatchUpload = async (onlyFailed = false) => {
    const targets = queue.filter((q) =>
      onlyFailed
        ? q.status === "error" || q.status === "cancelled"
        : q.status === "ready" || q.status === "error" || q.status === "cancelled",
    );
    if (targets.length === 0) return;

    if (
      duplicatePolicy === "replace" &&
      !confirmReplaceDuplicates &&
      targets.some((t) => t.isDuplicate)
    ) {
      showToast(
        "Please confirm duplicate replacement before overwriting existing images.",
        "error",
      );
      return;
    }

    pausedRef.current = false;
    cancelledRef.current = false;
    setIsPaused(false);
    setIsUploading(true);
    setCompletedSummary(null);

    let uploaded = 0;
    let skipped = 0;
    let failed = 0;
    let cancelled = 0;
    let cursor = 0;

    const worker = async () => {
      while (cursor < targets.length) {
        if (cancelledRef.current) break;
        while (pausedRef.current && !cancelledRef.current) {
          await new Promise((r) => setTimeout(r, 250));
        }
        if (cancelledRef.current) break;

        const idx = cursor++;
        const item = targets[idx];
        const outcome = await uploadOne(item, idx);
        if (outcome === "done") uploaded += 1;
        else if (outcome === "skipped") skipped += 1;
        else failed += 1;
      }
    };

    await Promise.all(
      Array.from(
        { length: Math.min(UPLOAD_CONCURRENCY, targets.length) },
        () => worker(),
      ),
    );

    if (cancelledRef.current) {
      setQueue((prev) =>
        prev.map((q) => {
          if (q.status === "ready") {
            cancelled += 1;
            return { ...q, status: "cancelled" };
          }
          return q;
        }),
      );
    }

    setIsUploading(false);
    setCurrentFileLabel(null);
    setCompletedSummary({ uploaded, skipped, failed, cancelled });

    if (failed === 0 && cancelled === 0) {
      showToast(
        `Import complete: ${uploaded} uploaded, ${skipped} duplicates skipped.`,
        "success",
      );
    } else {
      showToast(
        `Batch finished: ${uploaded} uploaded, ${skipped} skipped, ${failed} failed.`,
        "info",
      );
    }
  };

  const handleClose = () => {
    if (isUploading) return;
    queue.forEach((q) => URL.revokeObjectURL(q.previewUrl));
    setQueue([]);
    setInvalidFiles([]);
    setTotalDetected(0);
    setCompletedSummary(null);
    onClose();
  };

  const doneCount = queue.filter((q) => q.status === "done").length;
  const skippedCount = queue.filter((q) => q.status === "skipped").length;
  const failedCount = queue.filter((q) => q.status === "error").length;
  const dupCount = queue.filter((q) => q.isDuplicate).length;
  const overallPct =
    queue.length > 0
      ? Math.round(((doneCount + skippedCount) / queue.length) * 100)
      : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-[#012A5F]">
              {initialMode === "folder"
                ? "Upload Entire Event Folder"
                : "Upload Gallery Images"}
            </h2>
            <p className="text-xs text-slate-500">
              Select a parent folder (e.g.{" "}
              <span className="font-semibold text-[#012A5F]">
                Unihope activities/
              </span>
              ) or individual images. Subfolders automatically become albums.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isUploading}
            aria-label="Close upload modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/jpeg,image/jpg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) void processSelectedFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <input
            ref={folderInputRef}
            type="file"
            multiple
            // @ts-expect-error webkitdirectory is supported by Chromium/Edge/Firefox/Safari
            webkitdirectory=""
            directory=""
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) void processSelectedFiles(e.target.files);
              e.target.value = "";
            }}
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              if (e.dataTransfer.files?.length) {
                void processSelectedFiles(e.dataTransfer.files);
              }
            }}
            className={`flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl border-2 border-dashed p-5 transition-colors ${
              dragActive
                ? "border-[#012A5F] bg-[#012A5F]/5"
                : "border-slate-200 bg-slate-50/70"
            }`}
          >
            <div>
              <p className="text-sm font-semibold text-[#012A5F]">
                Drag &amp; drop images or select a folder from your computer
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                JPEG, JPG, PNG, WEBP · Max 5 MB each · Duplicate SHA-256 detection
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isUploading || scanning}
                onClick={() => folderInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-xl bg-[#012A5F] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#011f47] cursor-pointer"
              >
                <FolderUp className="h-4 w-4 text-[#F88C29]" />
                Upload Entire Folder
              </button>
              <button
                type="button"
                disabled={isUploading || scanning}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#012A5F] hover:bg-slate-50 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                Select Images
              </button>
            </div>
          </div>

          {scanning && (
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-medium text-[#012A5F]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Validating image headers and checking for duplicates...
            </div>
          )}

          {totalDetected > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
                <div className="rounded-lg bg-slate-50 p-2">
                  <p className="text-[10px] font-semibold uppercase text-slate-400">
                    Detected
                  </p>
                  <p className="text-sm font-bold text-[#012A5F]">
                    {totalDetected}
                  </p>
                </div>
                <div className="rounded-lg bg-emerald-50 p-2">
                  <p className="text-[10px] font-semibold uppercase text-[#12715B]">
                    Valid Images
                  </p>
                  <p className="text-sm font-bold text-[#12715B]">
                    {queue.length}
                  </p>
                </div>
                <div className="rounded-lg bg-red-50 p-2">
                  <p className="text-[10px] font-semibold uppercase text-red-600">
                    Invalid
                  </p>
                  <p className="text-sm font-bold text-red-600">
                    {invalidFiles.length}
                  </p>
                </div>
                <div className="rounded-lg bg-amber-50 p-2">
                  <p className="text-[10px] font-semibold uppercase text-amber-700">
                    Duplicates
                  </p>
                  <p className="text-sm font-bold text-amber-700">{dupCount}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-2">
                  <p className="text-[10px] font-semibold uppercase text-slate-500">
                    Uploaded / Failed
                  </p>
                  <p className="text-sm font-bold text-[#012A5F]">
                    {doneCount} / {failedCount}
                  </p>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mb-1">
                  <span className="truncate">
                    {currentFileLabel
                      ? `Uploading: ${currentFileLabel}`
                      : completedSummary
                        ? `Finished: ${completedSummary.uploaded} uploaded, ${completedSummary.skipped} skipped, ${completedSummary.failed} failed`
                        : "Ready to upload"}
                  </span>
                  <span className="tabular-nums font-semibold text-[#012A5F]">
                    {overallPct}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-[#12715B] transition-all duration-300"
                    style={{ width: `${overallPct}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {invalidFiles.length > 0 && (
            <div className="max-h-24 overflow-y-auto rounded-xl border border-red-200 bg-red-50 p-3 space-y-1">
              {invalidFiles.map((err, i) => (
                <p
                  key={i}
                  className="flex items-center gap-2 text-[11px] font-medium text-red-700"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {err}
                </p>
              ))}
            </div>
          )}

          {queue.length > 0 && (
            <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
              {queue.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-2.5 text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={item.previewUrl}
                      alt={item.title}
                      className="h-11 w-14 shrink-0 rounded-lg object-cover bg-slate-100"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-[#012A5F] truncate">
                        {item.originalFilename}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        Album:{" "}
                        <span className="font-medium text-slate-700">
                          {item.albumName}
                        </span>{" "}
                        · {item.category} · {(item.file.size / 1024).toFixed(0)}{" "}
                        KB
                      </p>
                      {item.error && (
                        <p className="text-[11px] text-red-600">{item.error}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.isDuplicate && item.status === "ready" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 border border-amber-200">
                        <CopyCheck className="h-3 w-3" />
                        Duplicate
                      </span>
                    )}
                    {item.status === "uploading" && (
                      <Loader2 className="h-4 w-4 animate-spin text-[#012A5F]" />
                    )}
                    {item.status === "done" && (
                      <CheckCircle2 className="h-4 w-4 text-[#12715B]" />
                    )}
                    {item.status === "skipped" && (
                      <span className="text-[10px] font-semibold text-slate-400">
                        Skipped
                      </span>
                    )}
                    {item.status === "cancelled" && (
                      <span className="text-[10px] font-semibold text-slate-400">
                        Cancelled
                      </span>
                    )}
                    {item.status !== "uploading" && item.status !== "done" && (
                      <button
                        type="button"
                        onClick={() => removeQueued(item.id)}
                        aria-label="Remove file"
                        className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Duplicate Handling Policy
              </label>
              <select
                value={duplicatePolicy}
                onChange={(e) => {
                  setDuplicatePolicy(e.target.value as "skip" | "replace");
                  setConfirmReplaceDuplicates(false);
                }}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="skip">
                  Skip existing files (Safe default — no duplicates)
                </option>
                <option value="replace">
                  Replace existing matching files (Requires confirmation)
                </option>
              </select>
              {duplicatePolicy === "replace" && (
                <label className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmReplaceDuplicates}
                    onChange={(e) =>
                      setConfirmReplaceDuplicates(e.target.checked)
                    }
                  />
                  Confirm replacing previously imported matching images
                </label>
              )}
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Starting Display Order
              </label>
              <input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value) || 0)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Batch Description (Optional)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Shared description for this import batch..."
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>

            <label className="sm:col-span-2 inline-flex items-center gap-2 font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#012A5F]"
              />
              Publish imported images immediately to /gallery
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5">
          <div className="flex items-center gap-2">
            {isUploading && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const next = !isPaused;
                    pausedRef.current = next;
                    setIsPaused(next);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#012A5F] cursor-pointer"
                >
                  {isPaused ? (
                    <Play className="h-3.5 w-3.5" />
                  ) : (
                    <Pause className="h-3.5 w-3.5" />
                  )}
                  {isPaused ? "Resume" : "Pause"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    cancelledRef.current = true;
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 cursor-pointer"
                >
                  <Ban className="h-3.5 w-3.5" />
                  Cancel Remaining
                </button>
              </>
            )}
            {!isUploading && failedCount > 0 && (
              <button
                type="button"
                onClick={() => void runBatchUpload(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Retry Failed ({failedCount})
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClose}
              disabled={isUploading}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              {completedSummary ? "Close" : "Cancel"}
            </button>
            <button
              type="button"
              disabled={
                isUploading ||
                scanning ||
                queue.filter(
                  (q) =>
                    q.status === "ready" ||
                    q.status === "error" ||
                    q.status === "cancelled",
                ).length === 0
              }
              onClick={() => void runBatchUpload(false)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#012A5F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#011f47] disabled:opacity-50 cursor-pointer"
            >
              {isUploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              {isUploading ? "Uploading..." : "Start Upload"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
