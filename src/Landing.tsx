import { useState } from "react";

import { Id } from "../convex/_generated/dataModel";
import { DayRecord } from "./Day";
import { HabitGrid } from "./HabitGrid";
import { useDayCount } from "./Habits";
import { Clock } from "./Stage";
import { Scene } from "./scenes";
import { TagArt } from "./TagArt";
import { keepFirstBlock } from "./firstBlock";
import { PlanForm } from "./forms";
import { Block, Habit, Result, TAGS, TAG_KEYS, Tag, clockText, dayKey, parseDay, shiftDay } from "./lib";
import { HabitDays, withDay } from "./streaks";
import { ThemeButton } from "./theme";

const today = dayKey();

function sample(
  tag: Tag,
  [hour, minute]: [number, number],
  minutes: number,
  plannedMinutes: number,
  result: Result,
  [title, plan, outcome]: [string, string, string],
): Block {
  const startedAt = parseDay(today).getTime() + (hour * 60 + minute) * 60_000;
  const workedMs = minutes * 60_000;
  return {
    _id: title as Id<"blocks">,
    _creationTime: startedAt,
    status: "finished",
    day: today,
    addedMinutes: 0,
    endsAt: startedAt + workedMs,
    ...{ tag, startedAt, workedMs, plannedMinutes, result, title, plan, outcome },
  };
}

const SAMPLES = [
  sample("body", [7, 10], 28, 35, "partly", ["Morning run", "5 km, easy pace.", "4 km. Stopped early because of the rain."]),
  sample("work", [9, 30], 95, 90, "done", ["Login screen", "A form that works on the phone.", "Works. The error message needs better words."]),
  sample("learn", [14, 0], 50, 50, "done", ["Read about indexes", "Finish the chapter.", "Finished it. Wrote four notes."]),
  sample("life", [18, 20], 35, 25, "done", ["Call home", "Plan the January trip.", "Dates are fixed. Tickets are next."]),
];

/** `marks` ends today: "x" is done, "-" is skipped, "." is empty. */
function sampleHabit(name: string, tag: Tag, minutes: number | undefined, marks: string): Habit {
  const days: HabitDays = {};
  [...marks].reverse().forEach((mark, i) => {
    if (mark !== ".") days[shiftDay(today, -i)] = mark === "x" ? "done" : "skip";
  });
  const _creationTime = parseDay(shiftDay(today, 1 - marks.length)).getTime();
  return { _id: name as Id<"habits">, _creationTime, userId: "sample" as Id<"users">, name, tag, minutes, days };
}

const SAMPLE_HABITS = [
  sampleHabit("Plan the day", "work", 10, "xxxxx--xxxxx--xxxxx"),
  sampleHabit("Read", "learn", 25, "xx.xxxxxx.xxxxxxxx."),
  sampleHabit("Gym", "body", undefined, "x.xx-xx.x.xx.xxx-x."),
  sampleHabit("Call home", "life", undefined, "...x......x...xx..x"),
];

function HabitDemo() {
  const [habits, setHabits] = useState(SAMPLE_HABITS);
  return (
    <HabitGrid
      habits={habits}
      today={today}
      lastDay={today}
      dayCount={useDayCount()}
      onSetDay={({ _id }, day, status) =>
        setHabits(habits.map((habit) => (habit._id === _id ? { ...habit, days: withDay(habit.days, day, status) } : habit)))
      }
    />
  );
}

function TimerDemo() {
  const [tag, setTag] = useState<Tag>("learn");
  const [minutes, setMinutes] = useState(32);
  return (
    <section className="stage demo" data-tag={tag} aria-label="Timer example">
      <Scene name="drain" left={minutes / 50} minutes={50} />
      <div className="run">
        <div>
          <h2>The colour is the time you have left</h2>
          <p>You can read it from across the room. Drag to try it.</p>
        </div>
        <Clock text={clockText(minutes * 60_000)} />
        <div className="row">
          <input
            type="range"
            min={0}
            max={50}
            value={50 - minutes}
            aria-label="Time spent"
            aria-valuetext={`${minutes} minutes left`}
            onChange={(event) => setMinutes(50 - Number(event.target.value))}
          />
          <div className="segments">
            {TAG_KEYS.map((key) => (
              <button key={key} aria-pressed={tag === key} onClick={() => setTag(key)}>
                {TAGS[key]}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function Landing() {
  return (
    <div className="landing">
      <header>
        <a href="#/" className="brand">
          Stint
        </a>
        <div className="row end">
          <ThemeButton className="ghost" />
          <a href="#/login" className="button quiet">
            Sign in
          </a>
        </div>
      </header>
      <section className="hero">
        <div>
          <h1>Plan the hour. Keep the habit.</h1>
          <p>Stint is a timer that asks what you plan to do and what happened, with a habit tracker beside it.</p>
          <PlanForm
            onSubmit={(values) => {
              keepFirstBlock(values);
              location.hash = "#/signup";
            }}
          >
            <button className="big">Start your first block</button>
          </PlanForm>
        </div>
        <TagArt />
      </section>
      <TimerDemo />
      <section className="sample">
        <div>
          <h2>Your plan stays beside the result</h2>
          <p>Every block is saved to its day, so you see where the time went. Select a row in this sample day.</p>
        </div>
        <div>
          <DayRecord day={today} blocks={SAMPLES} />
        </div>
      </section>
      <section className="tracker">
        <h2>Habits fill in as you work</h2>
        <p>
          Give a habit a length, and finishing its block marks the day. Days in a row join into one bar. Select a day in this
          sample to try it.
        </p>
        <HabitDemo />
      </section>
      <section className="closing" data-tag="work">
        <h2>Start with the next 25 minutes</h2>
        <p>Your timer and your habits are on your phone and your laptop. Each account sees only its own.</p>
        <a href="#/signup" className="button big">
          Create an account
        </a>
      </section>
    </div>
  );
}
