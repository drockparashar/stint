import { Box, MIN_SIZE, Point, Side, rotate } from "./geometry";
import { PictureItem } from "./lib";

/** A part of the whole picture, from its top left corner, in board units. */
export type Rect = { x: number; y: number; w: number; h: number };

/** Width divided by height. Free and Original have no number here. */
export const RATIOS = { Free: undefined, Original: undefined, Square: 1, "4:5": 4 / 5, "9:16": 9 / 16, "16:9": 16 / 9 };
export type Ratio = keyof typeof RATIOS;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max));

/** The whole picture as it lies on the board, and the part that the item shows. */
export function cropOf(item: PictureItem, natural: { w: number; h: number }): { full: Box; rect: Rect } {
  const edge = item.border?.width ?? 0;
  const [w, h] = [item.w - 2 * edge, item.h - 2 * edge];
  const scale = Math.max(w / natural.w, h / natural.h) * (item.zoom ?? 1);
  const size = { w: natural.w * scale, h: natural.h * scale };
  const rect = { x: (size.w - w) * item.focus.x, y: (size.h - h) * item.focus.y, w, h };
  const centre = rotate({ x: size.w / 2 - rect.x - w / 2, y: size.h / 2 - rect.y - h / 2 }, item.angle);
  return { full: { ...size, x: item.x + centre.x, y: item.y + centre.y, angle: item.angle }, rect };
}

/** The item that shows only this part. The part stays at its place on the board. */
export function cropItem(item: PictureItem, full: Box, rect: Rect): PictureItem {
  const edge = item.border?.width ?? 0;
  const centre = rotate({ x: rect.x + rect.w / 2 - full.w / 2, y: rect.y + rect.h / 2 - full.h / 2 }, full.angle);
  const along = (start: number, room: number) => (room > 0.01 ? clamp(start / room, 0, 1) : 0.5);
  return {
    ...item,
    x: full.x + centre.x,
    y: full.y + centre.y,
    w: rect.w + 2 * edge,
    h: rect.h + 2 * edge,
    zoom: Math.max(1, 1 / Math.max(rect.w / full.w, rect.h / full.h)),
    focus: { x: along(rect.x, full.w - rect.w), y: along(rect.y, full.h - rect.h) },
  };
}

export const moveRect = (rect: Rect, by: Point, full: Box): Rect => ({
  ...rect,
  x: clamp(rect.x + by.x, 0, full.w - rect.w),
  y: clamp(rect.y + by.y, 0, full.h - rect.h),
});

/** Moves one side or corner. The opposite one stays, and the part never leaves the picture. */
export function resizeRect(rect: Rect, side: Side, by: Point, full: Box, ratio?: number): Rect {
  const room = {
    w: side.x < 0 ? rect.x + rect.w : full.w - rect.x,
    h: side.y < 0 ? rect.y + rect.h : full.h - rect.y,
  };
  let w = side.x ? clamp(rect.w + by.x * side.x, MIN_SIZE, room.w) : rect.w;
  let h = side.y ? clamp(rect.h + by.y * side.y, MIN_SIZE, room.h) : rect.h;
  if (ratio) {
    w = Math.min(Math.max(w, h * ratio), room.w, room.h * ratio);
    h = w / ratio;
  }
  return { w, h, x: side.x < 0 ? rect.x + rect.w - w : rect.x, y: side.y < 0 ? rect.y + rect.h - h : rect.y };
}

/** The largest part with this shape, around the same centre where possible. */
export function shapeRect(rect: Rect, ratio: number, full: Box): Rect {
  const w = Math.min(full.w, full.h * ratio);
  const h = w / ratio;
  return moveRect({ x: rect.x + (rect.w - w) / 2, y: rect.y + (rect.h - h) / 2, w, h }, { x: 0, y: 0 }, full);
}
