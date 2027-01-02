import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";

import { components } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import { QueryCtx, internalMutation, query } from "./_generated/server";

export async function requireUser(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new Error("Not signed in");
  return userId;
}

export async function usernameOf(ctx: QueryCtx, userId: Id<"users">): Promise<string | null> {
  return await ctx.runQuery(components.authUsername.public.getUsername, { userId });
}

/** Runs inside every sign-up, so an error here stops the new account. */
export const createUser = internalMutation({
  args: { method: v.object({ name: v.literal("usernamePassword"), profile: v.object({}) }) },
  returns: v.id("users"),
  handler: async (ctx) => {
    if (process.env.SIGN_UPS_OPEN !== "true") throw new ConvexError("SIGN_UPS_CLOSED");

    const isFirst = !(await ctx.db.query("users").first());
    const userId = await ctx.db.insert("users", {});
    if (isFirst) {
      // Blocks saved before accounts existed belong to the first account
      const unowned = await ctx.db
        .query("blocks")
        .withIndex("by_user_status_day", (q) => q.eq("userId", undefined))
        .collect();
      for (const block of unowned) await ctx.db.patch("blocks", block._id, { userId });
    }
    return userId;
  },
});

export const me = query({
  args: {},
  handler: async (ctx): Promise<string | null> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    return await usernameOf(ctx, userId);
  },
});
