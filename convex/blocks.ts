import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";

import { Doc, Id } from "./_generated/dataModel";
import { MutationCtx, QueryCtx, mutation, query } from "./_generated/server";
import { markDay } from "./habits";
import { blockFields, result, tag } from "./schema";
import { requireUser } from "./users";

const MINUTE = 60_000;
const ACTIVE = ["running", "paused", "review"] as const;

async function findActive(ctx: QueryCtx, userId: Id<"users">) {
  for (const status of ACTIVE) {
    const block = await ctx.db
      .query("blocks")
      .withIndex("by_user_status_day", (q) => q.eq("userId", userId).eq("status", status))
      .first();
    if (block) return block;
  }
  return null;
}

/** Each user can have only one active block. */
async function assertNoActive(ctx: QueryCtx, userId: Id<"users">) {
  if (await findActive(ctx, userId)) throw new Error("Another block is active");
}

/** Gets a block of the signed-in user. */
async function getBlock(ctx: MutationCtx, id: Id<"blocks">) {
  const userId = await requireUser(ctx);
  const block = await ctx.db.get("blocks", id);
  if (block?.userId !== userId) throw new Error("Block not found");
  return block;
}

function remaining(block: Doc<"blocks">, now: number) {
  return block.status === "running" ? Math.max(0, block.endsAt! - now) : (block.remainingMs ?? 0);
}

function assertMinutes(minutes: number) {
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 480) {
    throw new Error("Length must be 1 to 480 whole minutes");
  }
}

function startFields(day: string, plannedMinutes: number) {
  const now = Date.now();
  return { status: "running" as const, day, startedAt: now, endsAt: now + plannedMinutes * MINUTE };
}

// A signed-out query returns nothing. An error would blank the page for a moment during sign-out.

export const current = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return { active: null, queue: [] };
    const queue = await ctx.db
      .query("blocks")
      .withIndex("by_user_status_day", (q) => q.eq("userId", userId).eq("status", "queued"))
      .collect();
    return { active: await findActive(ctx, userId), queue };
  },
});

export const byDay = query({
  args: { day: v.string() },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return await ctx.db
      .query("blocks")
      .withIndex("by_user_status_day", (q) => q.eq("userId", userId).eq("status", "finished").eq("day", args.day))
      .collect();
  },
});

export const byMonth = query({
  args: { month: v.string() }, // "YYYY-MM"
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    const blocks = await ctx.db
      .query("blocks")
      .withIndex("by_user_status_day", (q) =>
        q.eq("userId", userId).eq("status", "finished").gte("day", `${args.month}-01`).lte("day", `${args.month}-31`),
      )
      .collect();
    return blocks.map((block) => ({ day: block.day, tag: block.tag, workedMs: block.workedMs ?? 0 }));
  },
});

export const create = mutation({
  args: {
    title: v.string(),
    plan: v.string(),
    tag,
    plannedMinutes: v.number(),
    day: v.string(),
    start: v.boolean(),
    habitId: v.optional(v.id("habits")),
  },
  handler: async (ctx, { start, ...fields }) => {
    const userId = await requireUser(ctx);
    assertMinutes(fields.plannedMinutes);
    if (start) await assertNoActive(ctx, userId);
    await ctx.db.insert("blocks", {
      ...fields,
      userId,
      addedMinutes: 0,
      status: "queued",
      ...(start && startFields(fields.day, fields.plannedMinutes)),
    });
  },
});

export const start = mutation({
  args: { id: v.id("blocks"), day: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    await assertNoActive(ctx, userId);
    const block = await getBlock(ctx, args.id);
    if (block.status !== "queued") throw new Error("Block has already started");
    await ctx.db.patch("blocks", args.id, startFields(args.day, block.plannedMinutes));
  },
});

export const pause = mutation({
  args: { id: v.id("blocks") },
  handler: async (ctx, args) => {
    const block = await getBlock(ctx, args.id);
    if (block.status !== "running") return;
    const now = Date.now();
    await ctx.db.patch("blocks", args.id, {
      status: "paused",
      remainingMs: remaining(block, now),
      endsAt: Math.min(now, block.endsAt!),
    });
  },
});

export const resume = mutation({
  args: { id: v.id("blocks") },
  handler: async (ctx, args) => {
    const block = await getBlock(ctx, args.id);
    if (block.status !== "paused") return;
    const now = Date.now();
    await ctx.db.patch("blocks", args.id, {
      status: "running",
      endsAt: now + remaining(block, now),
      remainingMs: undefined,
    });
  },
});

/** Adds 5 minutes. A block in review starts to run again. A paused block stays paused. */
export const extend = mutation({
  args: { id: v.id("blocks") },
  handler: async (ctx, args) => {
    const block = await getBlock(ctx, args.id);
    if (block.status === "queued" || block.status === "finished") return;
    const now = Date.now();
    const left = remaining(block, now) + 5 * MINUTE;
    const addedMinutes = block.addedMinutes + 5;
    if (block.status === "paused") {
      await ctx.db.patch("blocks", args.id, { addedMinutes, remainingMs: left });
    } else {
      await ctx.db.patch("blocks", args.id, {
        addedMinutes,
        status: "running",
        endsAt: now + left,
        remainingMs: undefined,
        workedMs: undefined,
      });
    }
  },
});

/** Stops the clock. Safe to call twice, because every open device calls it at zero. */
export const finish = mutation({
  args: { id: v.id("blocks") },
  handler: async (ctx, args) => {
    const block = await getBlock(ctx, args.id);
    if (block.status !== "running" && block.status !== "paused") return;
    const now = Date.now();
    const remainingMs = remaining(block, now);
    await ctx.db.patch("blocks", args.id, {
      status: "review",
      remainingMs,
      endsAt: Math.min(now, block.endsAt!),
      workedMs: (block.plannedMinutes + block.addedMinutes) * MINUTE - remainingMs,
    });
  },
});

export const review = mutation({
  args: { id: v.id("blocks"), outcome: v.string(), result },
  handler: async (ctx, args) => {
    const block = await getBlock(ctx, args.id);
    if (block.status !== "review") return;
    await ctx.db.patch("blocks", args.id, {
      status: "finished",
      outcome: args.outcome,
      result: args.result,
      remainingMs: undefined,
    });
    if (block.habitId && args.result === "done") await markDay(ctx, block.habitId, block.day, "done");
  },
});

export const edit = mutation({
  args: {
    id: v.id("blocks"),
    title: v.string(),
    plan: v.string(),
    tag,
    plannedMinutes: v.optional(v.number()),
    outcome: v.optional(v.string()),
    result: v.optional(result),
  },
  handler: async (ctx, { id, ...fields }) => {
    const block = await getBlock(ctx, id);
    if (fields.plannedMinutes !== undefined) {
      assertMinutes(fields.plannedMinutes);
      if (block.status !== "queued") throw new Error("Length is fixed once a block starts");
    }
    await ctx.db.patch("blocks", id, fields);
  },
});

export const remove = mutation({
  args: { id: v.id("blocks") },
  handler: async (ctx, args) => {
    const block = await getBlock(ctx, args.id);
    await ctx.db.delete("blocks", block._id);
  },
});

/** Undo for remove. */
export const restore = mutation({
  args: { block: v.object(blockFields) },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    if (args.block.status !== "queued" && args.block.status !== "finished") await assertNoActive(ctx, userId);
    await ctx.db.insert("blocks", { ...args.block, userId });
  },
});
