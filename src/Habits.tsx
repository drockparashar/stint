import { FormEvent, ReactNode, useState, useSyncExternalStore } from "react";

import { Id } from "../convex/_generated/dataModel";
import { HabitGrid } from "./HabitGrid";
import { TagArt } from "./TagArt";
import { BlockActions, useHabitActions } from "./actions";
import { askToNotify } from "./alerts";
import { LengthMenu, TagMenu, canAutoFocus, toMinutes } from "./forms";
import { Habit, Tag, parseDay, shiftDay } from "./lib";
import { currentStreak, habitCount, habitsOn } from "./streaks";
import { Icon, Menu } from "./ui";

type HabitValues = Pick<Habit, "name" | "tag" | "minutes">;

const IDEAS: HabitValues[] = [
  { name: "Plan the day", tag: "work", minutes: 10 },
  { name: "Read", tag: "learn", minutes: 25 },
  { name: "Exercise", tag: "body" },
  { name: "Call someone", tag: "life" },
];

const wide = matchMedia("(min-width: 821px)");
const subscribeWide = (onChange: () => void) => {
  wide.addEventListener("change", onChange);
  return () => wide.removeEventListener("change", onChange);
};

export const useIsWide = () => useSyncExternalStore(subscribeWide, () => wide.matches);

/** Two weeks on a wide screen and one week on a phone, so that each day stays easy to tap. */
export const useDayCount = () => (useIsWide() ? 14 : 7);

function HabitForm(props: {
  initial?: HabitValues;
  children: ReactNode;
  onSubmit: (values: HabitValues) => Promise<unknown>;
}) {
  const [tag, setTag] = useState<Tag>(props.initial?.tag ?? "body");
  const [length, setLength] = useState(String(props.initial?.minutes ?? ""));
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name")).trim();
    if (name) void props.onSubmit({ name, tag, minutes: length.trim() ? toMinutes(length) : undefined });
  };
  return (
    <form className="planner" onSubmit={handleSubmit}>
      <input
        className="title"
        name="name"
        required
        maxLength={60}
        autoComplete="off"
        autoFocus={canAutoFocus}
        defaultValue={props.initial?.name}
        placeholder="What do you want to do every day?"
        aria-label="Habit name"
      />
      <div className="row">
        <TagMenu tag={tag} onChange={setTag} />
        <LengthMenu input={length} canBeEmpty onChange={setLength} />
        <div className="row end">{props.children}</div>
      </div>
    </form>
  );
}

export function HabitsPage({ habits, today }: { habits: Habit[]; today: string }) {
  const actions = useHabitActions();
  const dayCount = useDayCount();
  const [page, setPage] = useState(0);
  const [isAdding, setIsAdding] = useState(false);
  const [editing, setEditing] = useState<Id<"habits"> | null>(null);
  const lastDay = shiftDay(today, -page * dayCount);
  const period = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long" }).formatRange(
    parseDay(shiftDay(lastDay, 1 - dayCount)),
    parseDay(lastDay),
  );
  const edited = habits.find((habit) => habit._id === editing);

  return (
    <section className="habit-page">
      <div className="head">
        <h1>Habits</h1>
        {!!habits.length && !isAdding && (
          <button className="end" onClick={() => setIsAdding(true)}>
            Add a habit
          </button>
        )}
      </div>
      {isAdding && (
        <HabitForm
          onSubmit={async (values) => {
            if (await actions.create(values)) setIsAdding(false);
          }}
        >
          <button>Add habit</button>
          <button type="button" className="ghost first" onClick={() => setIsAdding(false)}>
            Cancel
          </button>
        </HabitForm>
      )}
      {habits.length ? (
        <>
          <div className="period">
            <nav className="arrows" aria-label="Period">
              <button className="ghost" aria-label="Earlier days" onClick={() => setPage(page + 1)}>
                <Icon name="left" />
              </button>
              <button className="ghost" aria-label="Later days" disabled={!page} onClick={() => setPage(page - 1)}>
                <Icon name="right" />
              </button>
            </nav>
            <span>{period}</span>
          </div>
          <HabitGrid
            habits={habits}
            today={today}
            lastDay={lastDay}
            dayCount={dayCount}
            onSetDay={({ _id: id }, day, status) => void actions.setDay({ id, day, status })}
            renderMenu={(habit) => (
              <Menu className="right" name={`${habit.name} options`} label={<Icon name="more" />}>
                <button onClick={() => setEditing(habit._id)}>Edit</button>
                <button className="danger" onClick={() => actions.remove(habit)}>
                  Delete
                </button>
              </Menu>
            )}
            editor={
              edited && {
                id: edited._id,
                form: (
                  <HabitForm
                    initial={edited}
                    onSubmit={async (values) => {
                      if (await actions.edit({ id: edited._id, ...values })) setEditing(null);
                    }}
                  >
                    <button>Save</button>
                    <button type="button" className="ghost first" onClick={() => setEditing(null)}>
                      Cancel
                    </button>
                  </HabitForm>
                ),
              }
            }
          />
          <p className="dim">
            Select a day to mark it done. Select it again to skip it, and once more to clear it. A skipped day does not break
            a streak.
          </p>
        </>
      ) : (
        !isAdding && (
          <div className="empty">
            <p>
              Pick one thing to do every day. If you give it a length, the timer can run it, and finishing the block marks the
              day.
            </p>
            <div className="row">
              {IDEAS.map((idea) => (
                <button key={idea.name} className="quiet" data-tag={idea.tag} onClick={() => actions.create(idea)}>
                  <span className="swatch" />
                  {idea.name}
                </button>
              ))}
              <button onClick={() => setIsAdding(true)}>Write your own</button>
            </div>
            <TagArt showWeek />
          </div>
        )
      )}
    </section>
  );
}

/** The habits of one day, to tick off. Only today shows the streaks and starts the timer. */
export function HabitChecklist(props: {
  habits: Habit[];
  day: string;
  today: string;
  hasActive: boolean;
  onCreateBlock: BlockActions["create"];
}) {
  const { day, today } = props;
  const actions = useHabitActions();
  const habits = habitsOn(props.habits, day);
  if (!habits.length) return null;
  const { done, total } = habitCount(habits, day);
  const isToday = day === today;

  return (
    <section className="checklist">
      <div className="head">
        <h2>Habits</h2>
        <p className="total dim">
          {done} of {total}
        </p>
      </div>
      <ul>
        {habits.map((habit) => {
          const isDone = habit.days[day] === "done";
          const streak = isToday ? currentStreak(habit.days, today) : 0;
          const { _id: id, name, tag, minutes } = habit;
          return (
            <li key={id} data-tag={tag} className="line">
              <button
                className="tick"
                role="checkbox"
                aria-checked={isDone}
                onClick={() => actions.setDay({ id, day, status: isDone ? undefined : "done" })}
              >
                <span className="box">{isDone && <Icon name="check" />}</span>
                <span className="name">
                  <b>{name}</b>
                </span>
                <span className="dim">{habit.days[day] === "skip" ? "Skipped" : !!streak && `${streak} ${streak === 1 ? "day" : "days"}`}</span>
                {minutes && isToday && <span className="dim end">{minutes} min</span>}
              </button>
              {minutes && isToday && !isDone && !props.hasActive && (
                <button
                  className="quiet small"
                  aria-label={`Start ${name}, ${minutes} minutes`}
                  onClick={() => {
                    askToNotify();
                    const block = { title: name, plan: "", tag, plannedMinutes: minutes, day };
                    void props.onCreateBlock({ ...block, start: true, habitId: id });
                  }}
                >
                  Start
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
