import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  MAX_GALLERY_IMAGE_BYTES,
  detectImageMagicBytes,
  extractAlbumFromRelativePath,
  inferCategoryFromAlbum,
  selectPublishedGalleryRecords,
  validateGalleryStorageMetadata,
} from "../../convex/lib/galleryValidation.ts";

describe("Gallery Management Validation, RBAC & Public Filtering", () => {
  const galleryConvexSource = fs.readFileSync(
    path.resolve("convex/gallery.ts"),
    "utf8",
  );

  it("validates allowed image MIME types and 5 MB max size from server storage metadata", () => {
    for (const mime of ["image/jpeg", "image/jpg", "image/png", "image/webp"]) {
      const res = validateGalleryStorageMetadata({
        contentType: mime,
        size: 1024 * 500,
      });
      assert.equal(res.valid, true);
    }

    const invalidType = validateGalleryStorageMetadata({
      contentType: "image/svg+xml",
      size: 1024,
    });
    assert.equal(invalidType.valid, false);

    const tooLarge = validateGalleryStorageMetadata({
      contentType: "image/png",
      size: MAX_GALLERY_IMAGE_BYTES + 1,
    });
    assert.equal(tooLarge.valid, false);

    const missing = validateGalleryStorageMetadata(null);
    assert.equal(missing.valid, false);
  });

  it("public gallery query returns ONLY published images ordered by sortOrder", () => {
    const records = [
      { _id: "1", isPublished: false, sortOrder: 1, createdAt: 100 },
      { _id: "2", isPublished: true, sortOrder: 3, createdAt: 200 },
      { _id: "3", isPublished: true, sortOrder: 1, createdAt: 300 },
    ];
    const result = selectPublishedGalleryRecords(records);
    assert.deepEqual(
      result.map((r) => r._id),
      ["3", "2"],
    );
  });

  it("enforces requireAdmin RBAC on all admin gallery mutations and queries", () => {
    for (const fn of [
      "generateUploadUrl",
      "saveImage",
      "updateImage",
      "replaceImage",
      "togglePublish",
      "deleteImage",
    ]) {
      const idx = galleryConvexSource.indexOf(`export const ${fn}`);
      assert.ok(idx !== -1, `Missing ${fn}`);
      const slice = galleryConvexSource.slice(idx, idx + 750);
      assert.equal(
        slice.includes('requireAdmin(ctx, ["owner", "admin"])'),
        true,
        `${fn} must enforce owner/admin RBAC`,
      );
    }

    const listIdx = galleryConvexSource.indexOf("export const listGalleryImages");
    const listSlice = galleryConvexSource.slice(listIdx, listIdx + 300);
    assert.equal(
      listSlice.includes('requireAdmin(ctx, ["owner", "admin", "viewer"])'),
      true,
    );
  });

  it("records audit logs and cleans up storage on failed validation, replace, and delete", () => {
    for (const action of [
      "GALLERY_IMAGE_UPLOADED",
      "GALLERY_IMAGE_UPDATED",
      "GALLERY_IMAGE_REPLACED",
      "GALLERY_IMAGE_DELETED",
      "GALLERY_IMAGE_PUBLISHED",
      "GALLERY_IMAGE_UNPUBLISHED",
    ]) {
      assert.equal(galleryConvexSource.includes(action), true);
    }
    assert.equal(galleryConvexSource.includes("ctx.storage.delete"), true);
  });

  it("extracts album names from nested folders and infers UNIHOPE categories", () => {
    assert.equal(
      extractAlbumFromRelativePath(
        "Unihope activities/Aug 2026 - Food donations/image1.jpg",
      ),
      "Aug 2026 - Food donations",
    );
    assert.equal(
      extractAlbumFromRelativePath(
        "Unihope activities/2026/Nov 2026 - School Donation/day1/img.png",
      ),
      "2026 / Nov 2026 - School Donation / day1",
    );
    assert.equal(
      extractAlbumFromRelativePath("Oct 2026 - Blood Donation/img.jpg"),
      "Oct 2026 - Blood Donation",
    );
    assert.equal(
      inferCategoryFromAlbum("Aug 2026 - Food donations"),
      "Food Distribution",
    );
    assert.equal(
      inferCategoryFromAlbum("Nov 2026 - School Donation"),
      "Education",
    );
    assert.equal(
      inferCategoryFromAlbum("Oct 2026 - Blood Donation"),
      "Healthcare",
    );
    assert.equal(
      inferCategoryFromAlbum("Sep - Mosquito Net Distribution"),
      "Healthcare",
    );
    assert.equal(inferCategoryFromAlbum("Sep 2026 - Tent Donation"), "Events");
  });

  it("detects actual JPEG, PNG, and WEBP magic bytes and rejects non-images", () => {
    assert.equal(
      detectImageMagicBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])),
      "image/jpeg",
    );
    assert.equal(
      detectImageMagicBytes(
        new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      ),
      "image/png",
    );
    assert.equal(
      detectImageMagicBytes(
        new Uint8Array([
          0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
        ]),
      ),
      "image/webp",
    );
    assert.equal(
      detectImageMagicBytes(new Uint8Array([0x3c, 0x73, 0x76, 0x67])),
      null,
    );
  });

  it("enforces duplicate contentHash detection and explicit skip/replace policy", () => {
    assert.equal(galleryConvexSource.includes("checkDuplicateHashes"), true);
    assert.equal(galleryConvexSource.includes("skipped_duplicate"), true);
    assert.equal(
      galleryConvexSource.includes('args.duplicateMode !== "replace"'),
      true,
    );
  });
});
