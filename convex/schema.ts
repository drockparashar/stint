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

export default defineSchema({
  users: defineTable({}), // Convex Auth keeps the usernames and passwords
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
});
