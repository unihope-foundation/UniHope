import { query } from "./_generated/server";
import { requireAdmin } from "./lib/adminAuth";

/**
 * Minimal authenticated identity verification test query.
 * Restricted to active administrators via requireAdmin.
 */
export const getViewerIdentity = query({
  args: {},
  handler: async (ctx) => {
    const admin = await requireAdmin(ctx, ["owner", "admin", "viewer"]);
    const identity = await ctx.auth.getUserIdentity();
    return {
      subject: identity?.subject ?? admin.clerkUserId,
      email: identity?.email ?? admin.email,
      name: identity?.name ?? admin.fullName,
      role: admin.role,
    };
  },
});

