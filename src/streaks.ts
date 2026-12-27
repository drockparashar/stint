import { Habit, dayKey, shiftDay } from "./lib";

/** The same rules as the streak calendar app. A "skip" day neither extends nor breaks a streak. */

export type HabitDays = Habit["days"];
export type DayStatus = HabitDays[string];

export function withDay(days: HabitDays, day: string, status?: DayStatus): HabitDays {
  const { [day]: _, ...rest } = days;
  return status ? { ...rest, [day]: status } : rest;
}

/** The habits that count on a day: those that existed then, and any that have a mark. */
export const habitsOn = (habits: Habit[], day: string) =>
  habits.filter((habit) => habit.days[day] || day >= dayKey(new Date(habit._creationTime)));

/** A skipped habit is not part of the total. */
export function habitCount(habits: Habit[], day: string) {
  const counted = habitsOn(habits, day).filter((habit) => habit.days[day] !== "skip");
  return { done: counted.filter((habit) => habit.days[day] === "done").length, total: counted.length };
}

/** Counts back from today. An empty today does not break the streak yet. */
export function currentStreak(days: HabitDays, today: string) {
  let streak = 0;
  for (let day = days[today] ? today : shiftDay(today, -1); days[day]; day = shiftDay(day, -1)) {
    if (days[day] === "done") streak++;
  }
  return streak;
}

export function bestStreak(days: HabitDays) {
  const marked = Object.keys(days).sort();
  let best = 0;
  let running = 0;
  marked.forEach((day, i) => {
    if (i && shiftDay(marked[i - 1], 1) !== day) running = 0;
    if (days[day] === "done") best = Math.max(best, ++running);
  });
  return best;
}

/**
 * Share of done days in the last 30 days as a whole percent, or null with no day to count.
 * Skip days, days before the habit existed, and an empty today do not count.
 */
export function completionRate({ days, _creationTime }: Habit, today: string) {
  const created = dayKey(new Date(_creationTime));
  const counted = Array.from({ length: 30 }, (_, i) => shiftDay(today, -i)).filter(
    (day) => day >= created && days[day] !== "skip" && (day !== today || days[day]),
  );
  if (!counted.length) return null;
  return Math.round((counted.filter((day) => days[day] === "done").length / counted.length) * 100);
}
