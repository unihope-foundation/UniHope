export const ALLOWED_GALLERY_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
] as const;

export const MAX_GALLERY_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export const GALLERY_CATEGORIES = [
  "Community Activities",
  "Education",
  "Healthcare",
  "Food Distribution",
  "Events",
  "Volunteers",
  "Other",
] as const;

export interface StorageFileMetadata {
  contentType?: string | null;
  size?: number | null;
}

/**
 * Validates authoritative Convex _storage metadata (never trusts browser-supplied metadata alone).
 */
export function validateGalleryStorageMetadata(
  meta: StorageFileMetadata | null | undefined,
): { valid: true; contentType: string; size: number } | { valid: false; error: string } {
  if (!meta) {
    return { valid: false, error: "Uploaded file was not found in storage." };
  }

  const contentType = (meta.contentType || "").toLowerCase().trim();
  const isAllowedType = (ALLOWED_GALLERY_MIME_TYPES as readonly string[]).includes(
    contentType,
  );

  if (!isAllowedType) {
    return {
      valid: false,
      error: `Invalid image format (${contentType || "unknown"}). Allowed formats: JPEG, JPG, PNG, WEBP.`,
    };
  }

  const size = typeof meta.size === "number" ? meta.size : 0;
  if (size <= 0) {
    return { valid: false, error: "Uploaded image file is empty." };
  }
  if (size > MAX_GALLERY_IMAGE_BYTES) {
    return {
      valid: false,
      error: "Image exceeds the 5 MB maximum file size limit.",
    };
  }

  return { valid: true, contentType, size };
}

/**
 * Inspects actual file header magic bytes to verify JPEG, PNG, or WEBP content.
 */
export function detectImageMagicBytes(
  bytes: Uint8Array,
): "image/jpeg" | "image/png" | "image/webp" | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

/**
 * Extracts album name from webkitRelativePath:
 * - "Unihope activities/Aug 2026 - Food donations/img1.jpg" -> "Aug 2026 - Food donations"
 * - "Aug 2026 - Food donations/img1.jpg" -> "Aug 2026 - Food donations"
 * - "img1.jpg" -> fallback
 */
export function extractAlbumFromRelativePath(
  relativePath: string,
  fallback = "General Activities",
): string {
  const parts = relativePath
    .split(/[/\\]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 3) {
    return parts.slice(1, -1).join(" / ");
  }
  if (parts.length === 2) {
    return parts[0];
  }
  return fallback;
}

/**
 * Maps an event folder / album name to a default UNIHOPE category.
 */
export function inferCategoryFromAlbum(albumName: string): string {
  const lower = albumName.toLowerCase();
  if (lower.includes("food") || lower.includes("meal")) return "Food Distribution";
  if (lower.includes("school") || lower.includes("edu") || lower.includes("book")) {
    return "Education";
  }
  if (
    lower.includes("blood") ||
    lower.includes("health") ||
    lower.includes("medical") ||
    lower.includes("mosquito")
  ) {
    return "Healthcare";
  }
  if (lower.includes("volunteer")) return "Volunteers";
  if (lower.includes("tent") || lower.includes("donat") || lower.includes("event")) {
    return "Events";
  }
  return "Community Activities";
}

/**
 * Filters and sorts public gallery items so unpublished records are never leaked.
 */
export function selectPublishedGalleryRecords<
  T extends { isPublished: boolean; sortOrder: number; createdAt: number },
>(records: T[]): T[] {
  return records
    .filter((item) => item.isPublished === true)
    .sort((a, b) => a.sortOrder - b.sortOrder || b.createdAt - a.createdAt);
}

