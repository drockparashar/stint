import { useQuery } from "convex/react";

import { api } from "../convex/_generated/api";
import { Habit, TAGS, TAG_KEYS, dayKey, dayTitle, duration, parseDay, sum, useToday } from "./lib";
import { habitCount, habitsOn } from "./streaks";
import { Icon } from "./ui";

const EIGHT_HOURS = 8 * 3_600_000;
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function shiftMonth(month: string, months: number) {
  const date = parseDay(`${month}-01`);
  date.setMonth(date.getMonth() + months);
  return dayKey(date).slice(0, 7);
}

export function Month({ month, habits }: { month: string; habits: Habit[] }) {
  const blocks = useQuery(api.blocks.byMonth, { month }) ?? [];
  const today = useToday();
  const first = parseDay(`${month}-01`);
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();

  /** The time per tag, without the tags that have none. */
  const parts = (day?: string) =>
    TAG_KEYS.map((tag) => ({
      tag,
      ms: sum(blocks.filter((b) => b.tag === tag && (!day || b.day === day)).map((b) => b.workedMs)),
    })).filter((part) => part.ms);
  const totals = parts();

  return (
    <section className="month">
      <div className="head">
        <h1>{first.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</h1>
        <nav className="arrows" aria-label="Months">
          <a href={`#/month/${shiftMonth(month, -1)}`} aria-label="Month before">
            <Icon name="left" />
          </a>
          {month < today.slice(0, 7) && (
            <a href={`#/month/${shiftMonth(month, 1)}`} aria-label="Month after">
              <Icon name="right" />
            </a>
          )}
        </nav>
        <p className="total">
          {duration(sum(totals.map((part) => part.ms)))}{" "}
          <span className="dim">
            in {blocks.length} {blocks.length === 1 ? "block" : "blocks"}
          </span>
        </p>
      </div>
      {!!totals.length && (
        <ul className="share">
          {totals.map(({ tag, ms }) => (
            <li key={tag} data-tag={tag} style={{ flexGrow: ms }}>
              <b>{TAGS[tag]}</b> {duration(ms)}
            </li>
          ))}
        </ul>
      )}
      {!!habits.length && (
        <ul className="legend">
          {habits.map((habit) => {
            const count = Object.keys(habit.days).filter(
              (day) => day.startsWith(month) && habit.days[day] === "done",
            ).length;
            return (
              <li key={habit._id} data-tag={habit.tag}>
                <span className="swatch" /> {habit.name}{" "}
                <span className="dim">
                  {count} {count === 1 ? "day" : "days"}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <div className="cal">
        {WEEKDAYS.map((weekday) => (
          <span key={weekday} className="dim">
            {weekday}
          </span>
        ))}
        {Array.from({ length: daysInMonth }, (_, i) => {
          const day = `${month}-${String(i + 1).padStart(2, "0")}`;
          const style = i === 0 ? { gridColumnStart: ((first.getDay() + 6) % 7) + 1 } : undefined;
          if (day > today) {
            return (
              <span key={day} className="cell later" style={style}>
                {i + 1}
              </span>
            );
          }
          const dayParts = parts(day);
          const dayTotal = sum(dayParts.map((part) => part.ms));
          const existing = habitsOn(habits, day);
          const { done, total } = habitCount(habits, day);
          const habitLabel = total ? `, ${done} of ${total} habits` : "";
          return (
            <a
              key={day}
              className="cell"
              style={style}
              href={day === today ? "#/" : `#/day/${day}`}
              aria-current={day === today ? "date" : undefined}
              aria-label={`${dayTitle(day)}, ${dayTotal ? duration(dayTotal) : "no blocks"}${habitLabel}`}
            >
              <div className="hours">
                <span>{i + 1}</span>
                {dayParts.map(({ tag, ms }) => (
                  <b key={tag} data-tag={tag} style={{ height: `${(ms / Math.max(EIGHT_HOURS, dayTotal)) * 100}%` }} />
                ))}
              </div>
              {!!habits.length && (
                <div className="marks">
                  {/* Every habit keeps its place, also on days before it existed */}
                  {habits.map((habit) => (
                    <i
                      key={habit._id}
                      data-tag={habit.tag}
                      className={existing.includes(habit) ? (habit.days[day] ?? "open") : undefined}
                    />
                  ))}
                </div>
              )}
            </a>
          );
        })}
      </div>
      <p className="dim">
        A full square is 8 hours.{!!habits.length && " The strip under it shows your habits, in the order above."} Select a
        day to open it.
      </p>
    </section>
  );
}
