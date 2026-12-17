"use client";

import React, { useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  Images,
  CheckCircle2,
  FileEdit,
  HardDrive,
  Search,
  LayoutGrid,
  List,
  Upload,
  FolderUp,
  Eye,
  Pencil,
  RefreshCw,
  Trash2,
  Globe,
  EyeOff,
  X,
} from "lucide-react";
import { ConfirmDialog, useAdminToast } from "@/components/admin/admin-utils";
import { GalleryUploadModal } from "@/components/admin/gallery/GalleryUploadModal";
import {
  ALLOWED_GALLERY_MIME_TYPES,
  GALLERY_CATEGORIES,
  MAX_GALLERY_IMAGE_BYTES,
} from "@/convex/lib/galleryValidation";

function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function AdminGalleryPage() {
  const { showToast } = useAdminToast();
  const access = useQuery(api.admin.getMyAdminAccess);
  const canEdit =
    access?.isAdmin && (access.role === "owner" || access.role === "admin");

  const data = useQuery(api.gallery.listGalleryImages);
  const generateUploadUrl = useMutation(api.gallery.generateUploadUrl);
  const updateImage = useMutation(api.gallery.updateImage);
  const replaceImage = useMutation(api.gallery.replaceImage);
  const togglePublish = useMutation(api.gallery.togglePublish);
  const deleteImage = useMutation(api.gallery.deleteImage);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">(
    "all",
  );
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [uploadMode, setUploadMode] = useState<"files" | "folder" | null>(null);

  const [previewItem, setPreviewItem] = useState<{
    url: string;
    title: string;
    description?: string;
    category: string;
  } | null>(null);

  const [editingItem, setEditingItem] = useState<{
    _id: Id<"galleryImages">;
    title: string;
    description: string;
    albumName: string;
    category: string;
    altText: string;
    sortOrder: number;
    isPublished: boolean;
  } | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<{
    _id: Id<"galleryImages">;
    title: string;
  } | null>(null);

  const [replacingId, setReplacingId] = useState<Id<"galleryImages"> | null>(
    null,
  );
  const replaceInputRef = useRef<HTMLInputElement>(null);

  const categories = useMemo(() => {
    const set = new Set<string>(GALLERY_CATEGORIES);
    for (const item of data?.items ?? []) {
      if (item.category) set.add(item.category);
    }
    return Array.from(set);
  }, [data?.items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.items ?? []).filter((item) => {
      if (statusFilter === "published" && !item.isPublished) return false;
      if (statusFilter === "draft" && item.isPublished) return false;
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      if (q) {
        const hay =
          `${item.title} ${item.description ?? ""} ${item.category} ${item.altText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data?.items, search, categoryFilter, statusFilter]);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    try {
      await updateImage({
        imageId: editingItem._id,
        title: editingItem.title,
        description: editingItem.description || undefined,
        albumName: editingItem.albumName || undefined,
        category: editingItem.category,
        altText: editingItem.altText,
        sortOrder: editingItem.sortOrder,
        isPublished: editingItem.isPublished,
      });
      showToast("Gallery image metadata updated.", "success");
      setEditingItem(null);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to update image.",
        "error",
      );
    }
  };

  const handleReplaceFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !replacingId) return;

    const mime = (file.type || "").toLowerCase();
    if (!(ALLOWED_GALLERY_MIME_TYPES as readonly string[]).includes(mime)) {
      showToast("Invalid format. Use JPEG, JPG, PNG, or WEBP.", "error");
      setReplacingId(null);
      return;
    }
    if (file.size <= 0 || file.size > MAX_GALLERY_IMAGE_BYTES) {
      showToast("Replacement image must be 5 MB or smaller.", "error");
      setReplacingId(null);
      return;
    }

    try {
      const postUrl = await generateUploadUrl({});
      const res = await fetch(postUrl, {
        method: "POST",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!res.ok) throw new Error(`Upload failed (${res.status})`);
      const { storageId } = (await res.json()) as { storageId: Id<"_storage"> };
      await replaceImage({ imageId: replacingId, newStorageId: storageId });
      showToast("Image replaced safely.", "success");
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : "Replacement failed. Original image preserved.",
        "error",
      );
    } finally {
      setReplacingId(null);
    }
  };

  const handleTogglePublish = async (
    id: Id<"galleryImages">,
    nextPublished: boolean,
  ) => {
    try {
      await togglePublish({ imageId: id, isPublished: nextPublished });
      showToast(
        nextPublished ? "Image published to website." : "Image moved to draft.",
        "success",
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to update publish state.",
        "error",
      );
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      await deleteImage({ imageId: deleteTarget._id });
      showToast(`"${deleteTarget.title}" deleted.`, "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to delete image.",
        "error",
      );
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-5">
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/webp"
        className="hidden"
        onChange={(e) => void handleReplaceFileSelected(e)}
      />

      {/* Top Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Upload, organize, publish, and manage photos displayed on{" "}
            <span className="font-semibold text-[#012A5F]">/gallery</span>
          </p>
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setUploadMode("folder")}
              className="inline-flex items-center gap-2 rounded-xl bg-[#012A5F] px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-[#011f47] transition-colors cursor-pointer"
            >
              <FolderUp className="h-4 w-4 text-[#F88C29]" />
              Upload Entire Folder
            </button>
            <button
              type="button"
              onClick={() => setUploadMode("files")}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-[#012A5F] shadow-xs hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              Upload Images
            </button>
          </div>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          {
            label: "Total Images",
            value: data ? String(data.stats.totalImages) : "—",
            icon: Images,
            tone: "text-[#012A5F] bg-[#012A5F]/8",
          },
          {
            label: "Published Images",
            value: data ? String(data.stats.publishedImages) : "—",
            icon: CheckCircle2,
            tone: "text-[#12715B] bg-[#12715B]/10",
          },
          {
            label: "Draft Images",
            value: data ? String(data.stats.draftImages) : "—",
            icon: FileEdit,
            tone: "text-[#F88C29] bg-amber-50",
          },
          {
            label: "Storage Used",
            value: data ? formatBytes(data.stats.totalStorageBytes) : "—",
            icon: HardDrive,
            tone: "text-slate-700 bg-slate-100",
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="flex items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs"
            >
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${kpi.tone}`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-500">
                  {kpi.label}
                </p>
                <p className="text-xl font-bold text-[#012A5F] tabular-nums">
                  {kpi.value}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Filter & View Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
        <div className="flex flex-1 flex-wrap items-center gap-2.5 min-w-[240px]">
          <div className="flex flex-1 min-w-[200px] max-w-xs items-center rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 focus-within:border-[#012A5F] focus-within:bg-white">
            <Search className="h-3.5 w-3.5 text-slate-400 mr-2 shrink-0" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, category, alt..."
              className="w-full bg-transparent text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#012A5F] focus:outline-none"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | "published" | "draft")
            }
            aria-label="Filter by status"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#012A5F] focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            aria-label="Grid view"
            className={`rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer ${viewMode === "grid"
              ? "bg-white text-[#012A5F] shadow-2xs"
              : "text-slate-500 hover:text-slate-700"
              }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            aria-label="List view"
            className={`rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer ${viewMode === "list"
              ? "bg-white text-[#012A5F] shadow-2xs"
              : "text-slate-500 hover:text-slate-700"
              }`}
          >
            <List className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Content */}
      {!data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white py-16 px-4 text-center">
          <Images className="h-10 w-10 text-slate-300 mb-3" />
          <p className="text-sm font-semibold text-[#012A5F]">
            No gallery images found
          </p>
          <p className="mt-1 text-xs text-slate-400 max-w-sm">
            {data.items.length === 0
              ? "Upload outreach, education, healthcare, or volunteer photos to display them on the public gallery."
              : "Try adjusting your search or category/status filters."}
          </p>
          {canEdit && data.items.length === 0 && (
            <button
              type="button"
              onClick={() => setUploadMode("folder")}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#012A5F] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              <FolderUp className="h-3.5 w-3.5 text-[#F88C29]" />
              Upload Entire Folder
            </button>
          )}
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredItems.map((item) => (
            <div
              key={item._id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs"
            >
              <div className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                {item.url ? (
                  <img
                    src={item.url}
                    alt={item.altText}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-slate-400">
                    Unavailable
                  </div>
                )}
                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold shadow-2xs ${item.isPublished
                      ? "bg-[#12715B] text-white"
                      : "bg-amber-500 text-white"
                      }`}
                  >
                    {item.isPublished ? "Published" : "Draft"}
                  </span>
                  <span className="rounded-full bg-slate-900/70 px-2 py-0.5 text-[10px] font-medium text-white">
                    #{item.sortOrder}
                  </span>
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between p-3.5 gap-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#F88C29] truncate">
                    {item.albumName ? `${item.albumName} · ${item.category}` : item.category}
                  </p>
                  <h3 className="mt-0.5 text-sm font-bold text-[#012A5F] truncate">
                    {item.title}
                  </h3>
                  {item.description && (
                    <p className="mt-1 text-xs text-slate-500 line-clamp-2">
                      {item.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      item.url &&
                      setPreviewItem({
                        url: item.url,
                        title: item.title,
                        description: item.description,
                        category: item.category,
                      })
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-[#012A5F] cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </button>

                  {canEdit && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setEditingItem({
                            _id: item._id,
                            title: item.title,
                            description: item.description ?? "",
                            albumName: item.albumName ?? "",
                            category: item.category,
                            altText: item.altText,
                            sortOrder: item.sortOrder,
                            isPublished: item.isPublished,
                          })
                        }
                        title="Edit metadata"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#012A5F] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReplacingId(item._id);
                          replaceInputRef.current?.click();
                        }}
                        title="Replace image"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#012A5F] cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void handleTogglePublish(item._id, !item.isPublished)
                        }
                        title={item.isPublished ? "Unpublish" : "Publish"}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#12715B] cursor-pointer"
                      >
                        {item.isPublished ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Globe className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({ _id: item._id, title: item.title })
                        }
                        title="Delete image"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="py-3 px-4">Image</th>
                <th className="py-3 px-4">Title</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Order</th>
                <th className="py-3 px-4">Size</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredItems.map((item) => (
                <tr key={item._id} className="hover:bg-slate-50/60">
                  <td className="py-2.5 px-4">
                    {item.url && (
                      <img
                        src={item.url}
                        alt={item.altText}
                        className="h-10 w-14 rounded-lg object-cover bg-slate-100"
                      />
                    )}
                  </td>
                  <td className="py-2.5 px-4 font-semibold text-[#012A5F]">
                    {item.title}
                  </td>
                  <td className="py-2.5 px-4 text-slate-600">{item.category}</td>
                  <td className="py-2.5 px-4 tabular-nums">#{item.sortOrder}</td>
                  <td className="py-2.5 px-4 text-slate-500 tabular-nums">
                    {formatBytes(item.fileSizeBytes ?? 0)}
                  </td>
                  <td className="py-2.5 px-4">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${item.isPublished
                        ? "bg-emerald-50 text-[#12715B]"
                        : "bg-amber-50 text-amber-700"
                        }`}
                    >
                      {item.isPublished ? "Published" : "Draft"}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-1">
                    <button
                      type="button"
                      onClick={() =>
                        item.url &&
                        setPreviewItem({
                          url: item.url,
                          title: item.title,
                          description: item.description,
                          category: item.category,
                        })
                      }
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                    {canEdit && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingItem({
                              _id: item._id,
                              title: item.title,
                              description: item.description ?? "",
                              albumName: item.albumName ?? "",
                              category: item.category,
                              altText: item.altText,
                              sortOrder: item.sortOrder,
                              isPublished: item.isPublished,
                            })
                          }
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReplacingId(item._id);
                            replaceInputRef.current?.click();
                          }}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleTogglePublish(item._id, !item.isPublished)
                          }
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                        >
                          {item.isPublished ? (
                            <EyeOff className="h-3.5 w-3.5" />
                          ) : (
                            <Globe className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({ _id: item._id, title: item.title })
                          }
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Upload Modal */}
      <GalleryUploadModal
        open={uploadMode !== null}
        initialMode={uploadMode ?? "files"}
        onClose={() => setUploadMode(null)}
        defaultSortOrder={(data?.stats.totalImages ?? 0) + 1}
      />

      {/* Preview Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 p-4"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="relative max-w-3xl w-full overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPreviewItem(null)}
              aria-label="Close preview"
              className="absolute top-3 right-3 z-10 rounded-full bg-white/90 p-1.5 text-slate-700 shadow-sm hover:bg-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={previewItem.url}
              alt={previewItem.title}
              className="max-h-[70vh] w-full object-contain bg-slate-950"
            />
            <div className="p-4">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#F88C29]">
                {previewItem.category}
              </span>
              <h3 className="text-base font-bold text-[#012A5F]">
                {previewItem.title}
              </h3>
              {previewItem.description && (
                <p className="mt-1 text-xs text-slate-500">
                  {previewItem.description}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Metadata Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form
            onSubmit={(e) => void handleSaveEdit(e)}
            className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-[#012A5F]">
                Edit Image Metadata
              </h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Title
                </label>
                <input
                  required
                  type="text"
                  value={editingItem.title}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, title: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Album / Event Folder
                </label>
                <input
                  type="text"
                  value={editingItem.albumName}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      albumName: e.target.value,
                    })
                  }
                  placeholder="e.g. Aug 2026 - Food donations"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Category
                </label>
                <input
                  required
                  type="text"
                  list="unihope-gallery-categories"
                  value={editingItem.category}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, category: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800"
                />
                <datalist id="unihope-gallery-categories">
                  {categories.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Display Order
                </label>
                <input
                  type="number"
                  value={editingItem.sortOrder}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      sortOrder: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Alt Text
                </label>
                <input
                  required
                  type="text"
                  value={editingItem.altText}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, altText: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={editingItem.description}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      description: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800"
                />
              </div>
              <label className="sm:col-span-2 inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingItem.isPublished}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      isPublished: e.target.checked,
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-[#012A5F]"
                />
                Published on public website
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#012A5F] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Gallery Image"
        description={`Are you sure you want to delete "${deleteTarget?.title ?? ""}"? This removes the image from Convex storage and the public gallery.`}
        confirmLabel="Delete Image"
        confirmVariant="danger"
        onConfirm={() => void handleDeleteConfirm()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
