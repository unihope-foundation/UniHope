import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireAdmin, recordAdminAudit } from "./lib/adminAuth";
import {
  selectPublishedGalleryRecords,
  validateGalleryStorageMetadata,
} from "./lib/galleryValidation";

/**
 * Generates a short-lived Convex File Storage upload URL.
 * Restricted to Owner & Admin roles.
 */
export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx, ["owner", "admin"]);
    return await ctx.storage.generateUploadUrl();
  },
});

/**
 * Checks which SHA-256 content hashes already exist in galleryImages
 * so bulk folder uploads can detect duplicates before uploading.
 */
export const checkDuplicateHashes = query({
  args: {
    hashes: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx, ["owner", "admin", "viewer"]);
    const matches: Array<{
      contentHash: string;
      imageId: string;
      title: string;
      albumName?: string;
      isPublished: boolean;
    }> = [];

    for (const hash of args.hashes.slice(0, 500)) {
      const existing = await ctx.db
        .query("galleryImages")
        .withIndex("by_content_hash", (q) => q.eq("contentHash", hash))
        .first();
      if (existing) {
        matches.push({
          contentHash: hash,
          imageId: String(existing._id),
          title: existing.title,
          albumName: existing.albumName,
          isPublished: existing.isPublished,
        });
      }
    }
    return matches;
  },
});

/**
 * Validates authoritative Convex _storage metadata and persists gallery image metadata.
 * Enforces duplicate detection via contentHash ("skip" vs explicit "replace").
 */
export const saveImage = mutation({
  args: {
    storageId: v.id("_storage"),
    originalFilename: v.optional(v.string()),
    title: v.string(),
    description: v.optional(v.string()),
    albumName: v.optional(v.string()),
    category: v.string(),
    altText: v.string(),
    sortOrder: v.number(),
    isPublished: v.boolean(),
    contentHash: v.optional(v.string()),
    duplicateMode: v.optional(v.union(v.literal("skip"), v.literal("replace"))),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx, ["owner", "admin"]);

    const storageMeta = await ctx.db.system.get(args.storageId);
    const validation = validateGalleryStorageMetadata(storageMeta);
    if (!validation.valid) {
      await ctx.storage.delete(args.storageId).catch(() => {});
      throw new Error(`INVALID_IMAGE: ${validation.error}`);
    }

    const title = args.title.trim();
    const altText = args.altText.trim();
    const category = args.category.trim() || "Other";
    const albumName = args.albumName?.trim() || undefined;
    if (!title) {
      await ctx.storage.delete(args.storageId).catch(() => {});
      throw new Error("VALIDATION_ERROR: Image title is required.");
    }
    if (!altText) {
      await ctx.storage.delete(args.storageId).catch(() => {});
      throw new Error("VALIDATION_ERROR: Alt text is required.");
    }

    // Duplicate detection by SHA-256 content hash
    if (args.contentHash) {
      const duplicate = await ctx.db
        .query("galleryImages")
        .withIndex("by_content_hash", (q) =>
          q.eq("contentHash", args.contentHash),
        )
        .first();

      if (duplicate) {
        if (args.duplicateMode !== "replace") {
          await ctx.storage.delete(args.storageId).catch(() => {});
          return {
            status: "skipped_duplicate" as const,
            imageId: duplicate._id,
          };
        }

        const oldStorageId = duplicate.storageId;
        await ctx.db.patch(duplicate._id, {
          storageId: args.storageId,
          originalFilename: args.originalFilename?.trim() || duplicate.originalFilename,
          title,
          description: args.description?.trim() || duplicate.description,
          albumName: albumName ?? duplicate.albumName,
          category,
          altText,
          fileSizeBytes: validation.size,
          contentType: validation.contentType,
          updatedAt: Date.now(),
        });

        if (oldStorageId !== args.storageId) {
          await ctx.storage.delete(oldStorageId).catch(() => {});
        }

        await recordAdminAudit(ctx, admin, {
          action: "GALLERY_IMAGE_REPLACED",
          resourceType: "galleryImages",
          resourceId: String(duplicate._id),
          metadata: { title, albumName, reason: "duplicate_confirmed_replace" },
        });

        return {
          status: "replaced" as const,
          imageId: duplicate._id,
        };
      }
    }

    const now = Date.now();
    const imageId = await ctx.db.insert("galleryImages", {
      storageId: args.storageId,
      originalFilename: args.originalFilename?.trim() || undefined,
      title,
      description: args.description?.trim() || undefined,
      albumName,
      category,
      altText,
      sortOrder: Number.isFinite(args.sortOrder) ? args.sortOrder : 0,
      isPublished: args.isPublished,
      contentHash: args.contentHash,
      fileSizeBytes: validation.size,
      contentType: validation.contentType,
      createdAt: now,
      updatedAt: now,
      createdBy: admin.email,
    });

    await recordAdminAudit(ctx, admin, {
      action: "GALLERY_IMAGE_UPLOADED",
      resourceType: "galleryImages",
      resourceId: String(imageId),
      metadata: {
        title,
        albumName,
        category,
        isPublished: args.isPublished,
        sizeBytes: validation.size,
      },
    });

    if (args.isPublished) {
      await recordAdminAudit(ctx, admin, {
        action: "GALLERY_IMAGE_PUBLISHED",
        resourceType: "galleryImages",
        resourceId: String(imageId),
        metadata: { title, albumName },
      });
    }

    return {
      status: "created" as const,
      imageId,
    };
  },
});

/**
 * Lists all gallery images (published + drafts) for the Admin Gallery Dashboard.
 * Requires Owner, Admin, or Viewer role.
 */
export const listGalleryImages = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx, ["owner", "admin", "viewer"]);

    const all = await ctx.db.query("galleryImages").collect();
    all.sort((a, b) => a.sortOrder - b.sortOrder || b.createdAt - a.createdAt);

    const items = await Promise.all(
      all.map(async (img) => ({
        ...img,
        url: await ctx.storage.getUrl(img.storageId),
      })),
    );

    const publishedImages = all.filter((i) => i.isPublished).length;
    const totalStorageBytes = all.reduce(
      (sum, i) => sum + (i.fileSizeBytes ?? 0),
      0,
    );
    const albums = new Set(
      all.map((i) => i.albumName || i.category).filter(Boolean),
    );

    return {
      items,
      stats: {
        totalImages: all.length,
        publishedImages,
        draftImages: all.length - publishedImages,
        albumCount: albums.size,
        totalStorageBytes,
      },
    };
  },
});

/**
 * Public query for /gallery.
 * Strictly returns ONLY published images ordered by sortOrder; never exposes drafts.
 */
export const getPublishedGallery = query({
  args: {},
  handler: async (ctx) => {
    const published = await ctx.db
      .query("galleryImages")
      .withIndex("by_published_order", (q) => q.eq("isPublished", true))
      .collect();

    const ordered = selectPublishedGalleryRecords(published);

    const resolved = await Promise.all(
      ordered.map(async (img) => {
        const url = await ctx.storage.getUrl(img.storageId);
        if (!url) return null;
        return {
          _id: img._id,
          title: img.title,
          description: img.description,
          albumName: img.albumName || img.category,
          category: img.category,
          altText: img.altText,
          sortOrder: img.sortOrder,
          url,
        };
      }),
    );

    return resolved.filter((item): item is NonNullable<typeof item> => item !== null);
  },
});

/**
 * Updates metadata fields on an existing gallery image.
 */
export const updateImage = mutation({
  args: {
    imageId: v.id("galleryImages"),
    title: v.string(),
    description: v.optional(v.string()),
    albumName: v.optional(v.string()),
    category: v.string(),
    altText: v.string(),
    sortOrder: v.number(),
    isPublished: v.boolean(),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx, ["owner", "admin"]);

    const existing = await ctx.db.get(args.imageId);
    if (!existing) {
      throw new Error("NOT_FOUND: Gallery image not found.");
    }

    const title = args.title.trim();
    const altText = args.altText.trim();
    if (!title || !altText) {
      throw new Error("VALIDATION_ERROR: Title and alt text are required.");
    }

    await ctx.db.patch(args.imageId, {
      title,
      description: args.description?.trim() || undefined,
      albumName: args.albumName?.trim() || undefined,
      category: args.category.trim() || "Other",
      altText,
      sortOrder: Number.isFinite(args.sortOrder) ? args.sortOrder : 0,
      isPublished: args.isPublished,
      updatedAt: Date.now(),
    });

    await recordAdminAudit(ctx, admin, {
      action: "GALLERY_IMAGE_UPDATED",
      resourceType: "galleryImages",
      resourceId: String(args.imageId),
      metadata: { title, albumName: args.albumName, isPublished: args.isPublished },
    });

    if (existing.isPublished !== args.isPublished) {
      await recordAdminAudit(ctx, admin, {
        action: args.isPublished
          ? "GALLERY_IMAGE_PUBLISHED"
          : "GALLERY_IMAGE_UNPUBLISHED",
        resourceType: "galleryImages",
        resourceId: String(args.imageId),
        metadata: { title },
      });
    }

    return { success: true };
  },
});

/**
 * Safely replaces an existing gallery image's storage file:
 * validates the new file first, updates the record, then deletes the old storage object.
 */
export const replaceImage = mutation({
  args: {
    imageId: v.id("galleryImages"),
    newStorageId: v.id("_storage"),
    newContentHash: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx, ["owner", "admin"]);

    const existing = await ctx.db.get(args.imageId);
    if (!existing) {
      await ctx.storage.delete(args.newStorageId).catch(() => {});
      throw new Error("NOT_FOUND: Gallery image not found.");
    }

    const storageMeta = await ctx.db.system.get(args.newStorageId);
    const validation = validateGalleryStorageMetadata(storageMeta);
    if (!validation.valid) {
      await ctx.storage.delete(args.newStorageId).catch(() => {});
      throw new Error(`INVALID_IMAGE: ${validation.error}`);
    }

    const oldStorageId = existing.storageId;

    await ctx.db.patch(args.imageId, {
      storageId: args.newStorageId,
      contentHash: args.newContentHash ?? existing.contentHash,
      fileSizeBytes: validation.size,
      contentType: validation.contentType,
      updatedAt: Date.now(),
    });

    if (oldStorageId !== args.newStorageId) {
      await ctx.storage.delete(oldStorageId).catch(() => {});
    }

    await recordAdminAudit(ctx, admin, {
      action: "GALLERY_IMAGE_REPLACED",
      resourceType: "galleryImages",
      resourceId: String(args.imageId),
      metadata: { title: existing.title, sizeBytes: validation.size },
    });

    return { success: true };
  },
});

/**
 * Toggles publish status of a gallery image.
 */
export const togglePublish = mutation({
  args: {
    imageId: v.id("galleryImages"),
    isPublished: v.boolean(),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx, ["owner", "admin"]);

    const existing = await ctx.db.get(args.imageId);
    if (!existing) {
      throw new Error("NOT_FOUND: Gallery image not found.");
    }

    await ctx.db.patch(args.imageId, {
      isPublished: args.isPublished,
      updatedAt: Date.now(),
    });

    await recordAdminAudit(ctx, admin, {
      action: args.isPublished
        ? "GALLERY_IMAGE_PUBLISHED"
        : "GALLERY_IMAGE_UNPUBLISHED",
      resourceType: "galleryImages",
      resourceId: String(args.imageId),
      metadata: { title: existing.title },
    });

    return { success: true };
  },
});

/**
 * Deletes a gallery image record and cleans up its Convex storage object.
 */
export const deleteImage = mutation({
  args: {
    imageId: v.id("galleryImages"),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx, ["owner", "admin"]);

    const existing = await ctx.db.get(args.imageId);
    if (!existing) {
      throw new Error("NOT_FOUND: Gallery image not found.");
    }

    await ctx.db.delete(args.imageId);
    await ctx.storage.delete(existing.storageId).catch(() => {});

    await recordAdminAudit(ctx, admin, {
      action: "GALLERY_IMAGE_DELETED",
      resourceType: "galleryImages",
      resourceId: String(args.imageId),
      metadata: { title: existing.title, category: existing.category },
    });

    return { success: true };
  },
});

