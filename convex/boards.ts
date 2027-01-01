import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";

import { internal } from "./_generated/api";
import { Doc, Id } from "./_generated/dataModel";
import { MutationCtx, QueryCtx, internalMutation, mutation, query } from "./_generated/server";
import { boardFields } from "./schema";
import { requireUser } from "./users";

const HOUR = 3_600_000;
const MAX_ITEMS = 200;
const MAX_TEXT = 1000;
const MAX_PICTURE_BYTES = 5 * 1024 * 1024;
const PICTURE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

/** Gets a board of the signed-in user. */
async function getBoard(ctx: MutationCtx, id: Id<"boards">) {
  const userId = await requireUser(ctx);
  const board = await ctx.db.get("boards", id);
  if (board?.userId !== userId) throw new Error("Board not found");
  return board;
}

function assertItems(items: Doc<"boards">["items"] = []) {
  if (items.length > MAX_ITEMS) throw new Error(`A board can have ${MAX_ITEMS} items`);
  if (items.some((item) => item.kind === "text" && item.text.length > MAX_TEXT)) {
    throw new Error(`A text can have ${MAX_TEXT} characters`);
  }
}

function picturesOf(ctx: QueryCtx, id: Id<"boards">) {
  return ctx.db
    .query("boardPictures")
    .withIndex("by_board", (q) => q.eq("boardId", id))
    .collect();
}

/** Adds the links of the board's own pictures. An item that names any other picture gets no link. */
async function withPictures(ctx: QueryCtx, board: Doc<"boards">) {
  const pictures: Record<Id<"boardPictures">, { url: string | null; smallUrl: string | null }> = {};
  for (const { _id, file, small } of await picturesOf(ctx, board._id)) {
    pictures[_id] = { url: await ctx.storage.getUrl(file), smallUrl: small ? await ctx.storage.getUrl(small) : null };
  }
  return { ...board, pictures };
}

export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    const boards = await ctx.db
      .query("boards")
      .withIndex("by_user", (q) => q.eq("userId", userId).eq("deletedAt", undefined))
      .order("desc")
      .collect();
    return await Promise.all(boards.map((board) => withPictures(ctx, board)));
  },
});

export const get = query({
  args: { id: v.string() }, // from the address, so it can be anything
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    const id = ctx.db.normalizeId("boards", args.id);
    const board = id && (await ctx.db.get("boards", id));
    if (!userId || !board || board.userId !== userId || board.deletedAt) return null;
    return await withPictures(ctx, board);
  },
});

/** The board on the Today page: the chosen one, or else the newest one that is not empty. */
export const today = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    const user = userId && (await ctx.db.get("users", userId));
    if (!user || user.todayBoard === null) return null;
    const chosen = user.todayBoard && (await ctx.db.get("boards", user.todayBoard));
    if (chosen && !chosen.deletedAt) return await withPictures(ctx, chosen);
    const newest = ctx.db
      .query("boards")
      .withIndex("by_user", (q) => q.eq("userId", user._id).eq("deletedAt", undefined))
      .order("desc");
    for await (const board of newest) if (board.items.length) return await withPictures(ctx, board);
    return null;
  },
});

/** Null hides the board from the Today page. */
export const showOnToday = mutation({
  args: { id: v.union(v.id("boards"), v.null()) },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    if (args.id) await getBoard(ctx, args.id);
    await ctx.db.patch("users", userId, { todayBoard: args.id });
  },
});

export const create = mutation({
  args: { name: boardFields.name, paper: boardFields.paper, items: boardFields.items },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    assertItems(args.items);
    const grid = { size: 50, isShown: true, isSnapping: false };
    return await ctx.db.insert("boards", { ...args, userId, grid });
  },
});

export const edit = mutation({
  args: {
    id: v.id("boards"),
    name: v.optional(boardFields.name),
    paper: boardFields.paper,
    grid: v.optional(boardFields.grid),
    items: v.optional(boardFields.items),
  },
  handler: async (ctx, { id, ...fields }) => {
    await getBoard(ctx, id);
    assertItems(fields.items);
    await ctx.db.patch("boards", id, fields);
  },
});

export const uploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireUser(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

/** Returns null for a file that is not an allowed picture. An error would undo the deletion of that file. */
export const addPicture = mutation({
  args: { id: v.id("boards"), file: v.id("_storage"), small: v.optional(v.id("_storage")) },
  handler: async (ctx, { id, file, small }) => {
    await getBoard(ctx, id);
    const files = small ? [file, small] : [file];
    for (const one of files) {
      const meta = await ctx.db.system.get("_storage", one);
      if (!meta || !PICTURE_TYPES.includes(meta.contentType ?? "") || meta.size > MAX_PICTURE_BYTES) {
        for (const each of files) await ctx.storage.delete(each);
        return null;
      }
    }
    return await ctx.db.insert("boardPictures", { boardId: id, file, small });
  },
});

/** Hides the board, so that Undo can bring it back. Its files go an hour later. */
export const setDeleted = mutation({
  args: { id: v.id("boards"), isDeleted: v.boolean() },
  handler: async (ctx, args) => {
    await getBoard(ctx, args.id);
    await ctx.db.patch("boards", args.id, { deletedAt: args.isDeleted ? Date.now() : undefined });
    if (args.isDeleted) await ctx.scheduler.runAfter(HOUR, internal.boards.purge, { id: args.id });
  },
});

export const purge = internalMutation({
  args: { id: v.id("boards") },
  handler: async (ctx, args) => {
    const board = await ctx.db.get("boards", args.id);
    // Undo brought it back, or a later deletion has its own hour
    if (!board?.deletedAt || Date.now() - board.deletedAt < HOUR) return;
    for (const { _id, file, small } of await picturesOf(ctx, args.id)) {
      await ctx.storage.delete(file);
      if (small) await ctx.storage.delete(small);
      await ctx.db.delete("boardPictures", _id);
    }
    await ctx.db.delete("boards", args.id);
  },
});
