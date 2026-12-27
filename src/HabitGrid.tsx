import { CSSProperties, ReactNode } from "react";

import { Id } from "../convex/_generated/dataModel";
import { Habit, parseDay, shiftDay } from "./lib";
import { DayStatus, bestStreak, completionRate, currentStreak } from "./streaks";

/** Each click moves a day to the next state: empty, done, skip, empty. */
const nextStatus = (status?: DayStatus): DayStatus | undefined =>
  status === "done" ? "skip" : status === "skip" ? undefined : "done";

const format = (day: string, options: Intl.DateTimeFormatOptions) => parseDay(day).toLocaleDateString("en-GB", options);

/** One row per habit and one column per day. Days in a row join into one bar. The landing page uses it with a sample. */
export function HabitGrid(props: {
  habits: Habit[];
  today: string;
  lastDay: string;
  dayCount: number;
  onSetDay: (habit: Habit, day: string, status?: DayStatus) => void;
  renderMenu?: (habit: Habit) => ReactNode;
  /** The habit that this form replaces. */
  editor?: { id: Id<"habits">; form: ReactNode };
}) {
  const { habits, today, lastDay, dayCount, editor } = props;
  const days = Array.from({ length: dayCount }, (_, i) => shiftDay(lastDay, i - dayCount + 1));
  return (
    <div className="habits" style={{ "--days": dayCount } as CSSProperties}>
      <div className="habit dates" aria-hidden="true">
        <div className="cells">
          {days.map((day) => (
            <span key={day} className={day === today ? "today" : undefined}>
              {format(day, { weekday: "narrow" })}
              <b>{parseDay(day).getDate()}</b>
            </span>
          ))}
        </div>
      </div>
      {habits.map((habit) => {
        if (editor?.id === habit._id) return <div key={habit._id}>{editor.form}</div>;
        const streak = currentStreak(habit.days, today);
        const rate = completionRate(habit, today);
        return (
          <div key={habit._id} className="habit" data-tag={habit.tag}>
            <div className="who">
              <span className="swatch" />
              <h3>{habit.name}</h3>
              {habit.minutes && <span className="dim">{habit.minutes} min</span>}
            </div>
            <div className="cells">
              {days.map((day) => {
                const status = habit.days[day];
                return (
                  <button
                    key={day}
                    className={status && `on ${status}`}
                    disabled={day > today}
                    aria-label={`${habit.name}, ${format(day, { day: "numeric", month: "long" })}, ${status ?? "not marked"}`}
                    onClick={() => props.onSetDay(habit, day, nextStatus(status))}
                  >
                    <i />
                  </button>
                );
              })}
            </div>
            <p className="stats">
              <b>
                {streak} {streak === 1 ? "day" : "days"}
              </b>
              <span className="dim">
                Best {bestStreak(habit.days)}
                {rate !== null && <span className="rate">, {rate}% in 30 days</span>}
              </span>
            </p>
            {props.renderMenu?.(habit)}
          </div>
        );
      })}
    </div>
  );
}
