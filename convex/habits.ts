import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";

import { Id } from "./_generated/dataModel";
import { MutationCtx, mutation, query } from "./_generated/server";
import { dayStatus, tag } from "./schema";
import { requireUser } from "./users";

const habitArgs = { name: v.string(), tag, minutes: v.optional(v.number()) };

/** Gets a habit of the signed-in user. */
async function getHabit(ctx: MutationCtx, id: Id<"habits">) {
  const userId = await requireUser(ctx);
  const habit = await ctx.db.get("habits", id);
  if (habit?.userId !== userId) throw new Error("Habit not found");
  return habit;
}

function assertMinutes(minutes?: number) {
  if (minutes !== undefined && (!Number.isInteger(minutes) || minutes < 1 || minutes > 480)) {
    throw new Error("Length must be 1 to 480 whole minutes");
  }
}

/** Sets one day of a habit. No status clears the day. */
export async function markDay(ctx: MutationCtx, id: Id<"habits">, day: string, status?: "done" | "skip") {
  await getHabit(ctx, id);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error("Invalid day");
  const month = day.slice(0, 7);
  const row = await ctx.db
    .query("habitMonths")
    .withIndex("by_habit_and_month", (q) => q.eq("habitId", id).eq("month", month))
    .unique();
  const days = { ...row?.days };
  if (status) days[day] = status;
  else delete days[day];
  if (row) await ctx.db.patch("habitMonths", row._id, { days });
  else await ctx.db.insert("habitMonths", { habitId: id, month, days });
}

export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    const habits = await ctx.db
      .query("habits")
      .withIndex("by_user", (q) => q.eq("userId", userId).eq("deletedAt", undefined))
      .collect();
    return await Promise.all(
      habits.map(async (habit) => {
        const months = await ctx.db
          .query("habitMonths")
          .withIndex("by_habit_and_month", (q) => q.eq("habitId", habit._id))
          .collect();
        const days: Record<string, "done" | "skip"> = Object.assign({}, ...months.map((month) => month.days));
        return { ...habit, days };
      }),
    );
  },
});

export const create = mutation({
  args: habitArgs,
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    assertMinutes(args.minutes);
    await ctx.db.insert("habits", { ...args, userId });
  },
});

export const edit = mutation({
  args: { id: v.id("habits"), ...habitArgs },
  handler: async (ctx, { id, name, tag, minutes }) => {
    await getHabit(ctx, id);
    assertMinutes(minutes);
    await ctx.db.patch("habits", id, { name, tag, minutes });
  },
});

/** Hides the habit and keeps its days, so that Undo can bring everything back. */
export const setDeleted = mutation({
  args: { id: v.id("habits"), isDeleted: v.boolean() },
  handler: async (ctx, args) => {
    await getHabit(ctx, args.id);
    await ctx.db.patch("habits", args.id, { deletedAt: args.isDeleted ? Date.now() : undefined });
  },
});

export const setDay = mutation({
  args: { id: v.id("habits"), day: v.string(), status: v.optional(dayStatus) },
  handler: async (ctx, args) => {
    await markDay(ctx, args.id, args.day, args.status);
  },
});
