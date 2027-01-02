import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const tag = v.union(v.literal("work"), v.literal("learn"), v.literal("body"), v.literal("life"));
export const result = v.union(v.literal("done"), v.literal("partly"), v.literal("missed"));
export const dayStatus = v.union(v.literal("done"), v.literal("skip"));

export const blockFields = {
  title: v.string(),
  plan: v.string(),
  tag,
  day: v.string(), // "YYYY-MM-DD" in the user's local time. Set again when the block starts.
  status: v.union(
    v.literal("queued"),
    v.literal("running"),
    v.literal("paused"),
    v.literal("review"), // stopped, waiting for the note
    v.literal("finished"),
  ),
  plannedMinutes: v.number(),
  addedMinutes: v.number(), // kept apart so the original plan stays visible
  startedAt: v.optional(v.number()),
  endsAt: v.optional(v.number()), // running: when it will end. Any later status: when it stopped.
  remainingMs: v.optional(v.number()), // set while paused or in review
  workedMs: v.optional(v.number()),
  outcome: v.optional(v.string()),
  result: v.optional(result),
  habitId: v.optional(v.id("habits")), // a block that was started from a habit
};

const itemFields = {
  id: v.string(),
  x: v.number(), // the centre, in board units. A board is 1600 by 1000.
  y: v.number(),
  w: v.number(),
  h: v.number(),
  angle: v.number(), // in radians
  group: v.optional(v.string()), // items with the same value belong together
  border: v.optional(v.object({ width: v.number(), colour: v.string() })),
  animation: v.optional(v.union(v.literal("fade"), v.literal("rise"), v.literal("settle"))), // plays when the board opens
};

export const boardFields = {
  name: v.string(),
  paper: v.optional(v.string()), // missing on boards from before there were paper colours
  // `hasGuides` is missing on boards from before there were helper lines, and means yes
  grid: v.object({ size: v.number(), isShown: v.boolean(), isSnapping: v.boolean(), hasGuides: v.optional(v.boolean()) }),
  // From back to front, so the order is also the layer order
  items: v.array(
    v.union(
      v.object({
        ...itemFields,
        kind: v.literal("picture"),
        // Only one of the two. With neither, it is an empty frame that waits for a photo.
        picture: v.optional(v.id("boardPictures")),
        art: v.optional(v.string()), // a file in public/library
        hue: v.optional(v.number()), // turns the accent colour of a doodle, in degrees
        focus: v.object({ x: v.number(), y: v.number() }), // the part that a crop keeps, from 0 to 1
        zoom: v.optional(v.number()), // 1 or missing: the crop keeps as much as fits
      }),
      v.object({
        ...itemFields,
        kind: v.literal("text"),
        text: v.string(),
        font: v.string(), // one of FONTS in src/boardText.ts
        size: v.number(),
        align: v.union(v.literal("left"), v.literal("center"), v.literal("right")),
        colour: v.string(),
      }),
      v.object({
        ...itemFields,
        kind: v.literal("shape"),
        shape: v.string(), // one of SHAPES in src/library.ts
        colour: v.string(),
      }),
    ),
  ),
};

export default defineSchema({
  // Convex Auth keeps the usernames and passwords
  users: defineTable({
    todayBoard: v.optional(v.union(v.id("boards"), v.null())), // missing: the newest board. null: no board.
  }),
  blocks: defineTable({
    ...blockFields,
    userId: v.optional(v.id("users")), // missing only on blocks saved before accounts existed
  }).index("by_user_status_day", ["userId", "status", "day", "startedAt"]),
  habits: defineTable({
    userId: v.id("users"),
    name: v.string(),
    tag,
    minutes: v.optional(v.number()), // a habit with a length can start the timer
    deletedAt: v.optional(v.number()),
  }).index("by_user", ["userId", "deletedAt"]),
  // One row per month, because a row per day costs much more to read
  habitMonths: defineTable({
    habitId: v.id("habits"),
    month: v.string(), // "YYYY-MM"
    days: v.record(v.string(), dayStatus), // by "YYYY-MM-DD"
  }).index("by_habit_and_month", ["habitId", "month"]),
  boards: defineTable({
    ...boardFields,
    userId: v.id("users"),
    deletedAt: v.optional(v.number()),
    shareKey: v.optional(v.string()), // the secret part of the link. Missing: the board is not shared.
  })
    .index("by_user", ["userId", "deletedAt"])
    .index("by_share_key", ["shareKey"]),
  // A shared board that another user added to their own boards
  addedBoards: defineTable({
    userId: v.id("users"),
    boardId: v.id("boards"),
  })
    .index("by_user_and_board", ["userId", "boardId"])
    .index("by_board", ["boardId"]),
  boardPictures: defineTable({
    boardId: v.id("boards"),
    file: v.id("_storage"),
    small: v.optional(v.id("_storage")), // missing when the picture is small already, or moves
  }).index("by_board", ["boardId"]),
});
