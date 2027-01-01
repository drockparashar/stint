import { FunctionReturnType } from "convex/server";
import { useEffect, useState } from "react";

import { api } from "../convex/_generated/api";
import { Doc } from "../convex/_generated/dataModel";

export type Block = Doc<"blocks">;
export type Habit = FunctionReturnType<typeof api.habits.list>[number];
export type Board = NonNullable<FunctionReturnType<typeof api.boards.get>>;
export type BoardItem = Board["items"][number];
export type PictureItem = Extract<BoardItem, { kind: "picture" }>;
export type ShapeItem = Extract<BoardItem, { kind: "shape" }>;
export type TextItem = Extract<BoardItem, { kind: "text" }>;
export type Tag = Block["tag"];
export type Result = NonNullable<Block["result"]>;

export const TAGS: Record<Tag, string> = { work: "Work", learn: "Learn", body: "Body", life: "Life" };
export const RESULTS: Record<Result, string> = { done: "Done", partly: "Partly", missed: "Not done" };
export const TAG_KEYS = Object.keys(TAGS) as Tag[];

const MINUTE = 60_000;
const pad = (n: number) => String(n).padStart(2, "0");

export const dayKey = (date = new Date()) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

// "YYYY-MM-DD" alone parses as UTC, so build a local date from its parts
export function parseDay(day: string) {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
}

export function shiftDay(day: string, days: number) {
  const date = parseDay(day);
  date.setDate(date.getDate() + days);
  return dayKey(date);
}

export const dayTitle = (day: string) =>
  parseDay(day).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

export const timeOf = (ms: number) => {
  const date = new Date(ms);
  return `${date.getHours()}:${pad(date.getMinutes())}`;
};

export function duration(ms: number) {
  const minutes = Math.round(ms / MINUTE);
  const hours = Math.floor(minutes / 60);
  if (!hours) return `${minutes} min`;
  return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`;
}

export const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);

export const totalMs = (block: Block) => (block.plannedMinutes + block.addedMinutes) * MINUTE;

export const remainingMs = (block: Block, now: number) =>
  block.status === "running" ? Math.max(0, block.endsAt! - now) : (block.remainingMs ?? 0);

export function clockText(ms: number) {
  const seconds = Math.ceil(ms / 1000);
  return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
}

/** Current time, updated 4 times a second. Pass the floating window so its clock runs while this tab is hidden. */
export function useNow(win: Window = window) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = win.setInterval(() => setNow(Date.now()), 250);
    return () => win.clearInterval(timer);
  }, [win]);
  return now;
}

export function useHash() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const onChange = () => {
      setHash(location.hash);
      scrollTo(0, 0);
    };
    addEventListener("hashchange", onChange);
    return () => removeEventListener("hashchange", onChange);
  }, []);
  return hash;
}

/** Today's key. Changes when the local day changes. */
export function useToday() {
  const [today, setToday] = useState(dayKey);
  useEffect(() => {
    const timer = setInterval(() => setToday(dayKey()), 15_000);
    return () => clearInterval(timer);
  }, []);
  return today;
}

export function dayMarkdown(day: string, blocks: Block[]) {
  const lines = blocks.map((block) =>
    [
      `## ${block.title}`,
      `${timeOf(block.startedAt!)} to ${timeOf(block.endsAt!)}, ${duration(block.workedMs!)} of ${block.plannedMinutes} min planned. ${TAGS[block.tag]}. ${RESULTS[block.result!]}.`,
      block.plan && `**Plan:** ${block.plan}`,
      block.outcome && `**What happened:** ${block.outcome}`,
    ]
      .filter(Boolean)
      .join("\n\n"),
  );
  return [`# ${dayTitle(day)}`, ...lines].join("\n\n") + "\n";
}
