/** The maths of a board item. `x` and `y` are the centre, because CSS also rotates around the centre. */

export type Point = { x: number; y: number };
export type Box = Point & { w: number; h: number; angle: number };
/** Which side a handle is on: -1, 0 or 1 for each axis. A corner has no 0. */
export type Side = { x: number; y: number };
export const SIDES: Side[] = [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((x) => ({ x, y }))).filter(({ x, y }) => x || y);
export type Axis = "x" | "y";
/** A line at one place of `axis`, which runs `from` `to` on the other axis. With a `gap`, it runs along `axis` and shows that distance. */
export type Guide = { axis: Axis; at: number; from: number; to: number; gap?: number };

export const BOARD = { w: 1600, h: 1000 };
export const MIN_SIZE = 24;
const QUARTER = Math.PI / 4;
const SIZE = { x: "w", y: "h" } as const;

export function rotate({ x, y }: Point, angle: number): Point {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: x * cos - y * sin, y: x * sin + y * cos };
}

/** The place of a corner or a side on the board. */
export function sidePoint(box: Box, side: Side): Point {
  const offset = rotate({ x: (side.x * box.w) / 2, y: (side.y * box.h) / 2 }, box.angle);
  return { x: box.x + offset.x, y: box.y + offset.y };
}

/** Moves one side to the pointer. The opposite side stays where it is. A corner keeps the shape. */
export function resize<T extends Box>(box: T, side: Side, pointer: Point): T {
  const fixed = sidePoint(box, { x: -side.x, y: -side.y });
  const local = rotate({ x: pointer.x - fixed.x, y: pointer.y - fixed.y }, -box.angle);
  let w = side.x ? Math.max(MIN_SIZE, local.x * side.x) : box.w;
  let h = side.y ? Math.max(MIN_SIZE, local.y * side.y) : box.h;
  if (side.x && side.y) {
    const scale = Math.max(w / box.w, h / box.h);
    w = box.w * scale;
    h = box.h * scale;
  }
  const centre = rotate({ x: (side.x * w) / 2, y: (side.y * h) / 2 }, box.angle);
  return { ...box, w, h, x: fixed.x + centre.x, y: fixed.y + centre.y };
}

/** Half of the space that a rotated box takes on each axis. */
function reach({ w, h, angle }: Box): Point {
  const cos = Math.abs(Math.cos(angle));
  const sin = Math.abs(Math.sin(angle));
  return { x: (w * cos + h * sin) / 2, y: (w * sin + h * cos) / 2 };
}

/** Where a box starts and ends on each axis. */
type Span = Record<Axis, [number, number]>;
type Line = { at: number; from: number; to: number };
type Gap = { before: Span; after: Span; size: number };
/** What a moving item can line up with. It is made once, when a drag starts. */
export type Helpers = { lines: Record<Axis, Line[]>; spans: Span[]; gaps: Record<Axis, Gap[]> };
export type Snap = { helpers?: Helpers; grid?: number; near: number };

const AXES = ["x", "y"] as const;
const OTHER = { x: "y", y: "x" } as const;
const SAME = 0.5; // board units. Less than this is not visible.

function spanOf(box: Box): Span {
  const half = reach(box);
  return { x: [box.x - half.x, box.x + half.x], y: [box.y - half.y, box.y + half.y] };
}
const overlap = (a: [number, number], b: [number, number]) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > SAME;

/** The upright box around all boxes. */
export function boundsOf(boxes: Box[]): Box {
  const spans = boxes.map(spanOf);
  const side = (axis: Axis) => [Math.min(...spans.map((span) => span[axis][0])), Math.max(...spans.map((span) => span[axis][1]))];
  const [left, right] = side("x");
  const [top, bottom] = side("y");
  return { x: (left + right) / 2, y: (top + bottom) / 2, w: right - left, h: bottom - top, angle: 0 };
}

export const isTouching = (a: Box, b: Box) => AXES.every((axis) => overlap(spanOf(a)[axis], spanOf(b)[axis]));

/** Moves one item of a selection along, when the box around the selection goes `from` one place, size and angle `to` another. */
export function follow<T extends Box>(item: T, from: Box, to: Box): T {
  const scale = to.w / from.w;
  const turn = to.angle - from.angle;
  const offset = rotate({ x: item.x - from.x, y: item.y - from.y }, turn);
  return {
    ...item,
    x: to.x + offset.x * scale,
    y: to.y + offset.y * scale,
    w: item.w * scale,
    h: item.h * scale,
    angle: turn ? normalAngle(item.angle + turn) : item.angle,
  };
}

/** The edges and the centres of the board and of the other items, and the gaps between those items. */
export function helpersFor(others: Box[]): Helpers {
  const spans = others.map(spanOf);
  const board = spanOf({ x: BOARD.w / 2, y: BOARD.h / 2, ...BOARD, angle: 0 });
  const linesOn = (axis: Axis) =>
    [board, ...spans].flatMap((span) => {
      const [start, end] = span[axis];
      const [from, to] = span[OTHER[axis]];
      return [start, (start + end) / 2, end].map((at) => ({ at, from, to }));
    });
  /** Each item and the next one in its row, or in its column. */
  const gapsOn = (axis: Axis) =>
    spans.flatMap((before) => {
      const after = spans
        .filter((span) => overlap(span[OTHER[axis]], before[OTHER[axis]]) && span[axis][0] - before[axis][1] > SAME)
        .sort((a, b) => a[axis][0] - b[axis][0])[0];
      return after ? [{ before, after, size: after[axis][0] - before[axis][1] }] : [];
    });
  return { lines: { x: linesOn("x"), y: linesOn("y") }, spans, gaps: { x: gapsOn("x"), y: gapsOn("y") } };
}

/** The items on both sides of a span in its row, or in its column. */
function neighbours(span: Span, axis: Axis, spans: Span[], slack: number) {
  const row = spans.filter((other) => overlap(other[OTHER[axis]], span[OTHER[axis]]));
  const before = row.filter((other) => other[axis][1] <= span[axis][0] + slack).sort((a, b) => b[axis][1] - a[axis][1])[0];
  const after = row.filter((other) => other[axis][0] >= span[axis][1] - slack).sort((a, b) => a[axis][0] - b[axis][0])[0];
  return { before, after } as { before?: Span; after?: Span };
}

/** The moves that make two gaps equal: in the middle of two items, or as far from an item as that one is from the next. */
function spacingMoves(span: Span, axis: Axis, { spans, gaps }: Helpers, near: number) {
  const [start, end] = span[axis];
  const { before, after } = neighbours(span, axis, spans, near);
  const moves: number[] = [];
  if (before && after && after[axis][0] - before[axis][1] >= end - start) {
    moves.push((before[axis][1] + after[axis][0]) / 2 - (start + end) / 2);
  }
  for (const gap of gaps[axis]) {
    if (gap.after === before) moves.push(gap.after[axis][1] + gap.size - start);
    if (gap.before === after) moves.push(gap.before[axis][0] - gap.size - end);
  }
  return moves;
}

const smallest = (moves: number[], near: number) =>
  moves.filter((move) => Math.abs(move) < near).sort((a, b) => Math.abs(a) - Math.abs(b))[0] as number | undefined;

const gridMoves = (points: number[], grid?: number) => (grid ? points.map((point) => Math.round(point / grid) * grid - point) : []);

/** The lines that really touch the box now. Lines at the same place become one. */
function linesAt(span: Span, axis: Axis, points: number[], { lines }: Helpers): Guide[] {
  const guides = new Map<number, Guide>();
  for (const { at, from, to } of lines[axis]) {
    if (!points.some((point) => Math.abs(point - at) < SAME)) continue;
    const key = Math.round(at);
    const [start, end] = span[OTHER[axis]];
    const known = guides.get(key) ?? { axis, at, from: start, to: end };
    guides.set(key, { ...known, from: Math.min(known.from, from), to: Math.max(known.to, to) });
  }
  return [...guides.values()];
}

/** The equal gaps next to the box now. */
function gapsAt(span: Span, axis: Axis, { spans, gaps }: Helpers): Guide[] {
  const { before, after } = neighbours(span, axis, spans, SAME);
  const between = (a: Span, b: Span): Guide => {
    const across = OTHER[axis];
    const at = (Math.max(a[across][0], b[across][0]) + Math.min(a[across][1], b[across][1])) / 2;
    return { axis, at, from: a[axis][1], to: b[axis][0], gap: b[axis][0] - a[axis][1] };
  };
  const left = before && between(before, span);
  const right = after && between(span, after);
  const isSame = (a: Guide | undefined, size: number | undefined) => !!a && size !== undefined && a.gap! > SAME && Math.abs(a.gap! - size) < SAME;
  const shown = new Set<Guide>();
  if (left && right && isSame(left, right.gap)) shown.add(left).add(right);
  for (const gap of gaps[axis]) {
    if (gap.after === before && isSame(left, gap.size)) shown.add(left!).add(between(gap.before, gap.after));
    if (gap.before === after && isSame(right, gap.size)) shown.add(right!).add(between(gap.before, gap.after));
  }
  return [...shown];
}

/** Snaps to lines and equal gaps first. The grid counts only when none of them is near. */
export function snapMove<T extends Box>(box: T, { helpers, grid, near }: Snap, axes: readonly Axis[] = AXES): { box: T; guides: Guide[] } {
  const moved = { ...box };
  const pointsOf = ([start, end]: [number, number]) => [start, (start + end) / 2, end];
  for (const axis of axes) {
    const span = spanOf(box);
    const points = pointsOf(span[axis]);
    const moves = helpers ? [...helpers.lines[axis].flatMap(({ at }) => points.map((point) => at - point)), ...spacingMoves(span, axis, helpers, near)] : [];
    moved[axis] += smallest(moves, near) ?? smallest(gridMoves(points, grid), near) ?? 0;
  }
  if (!helpers) return { box: moved, guides: [] };
  const span = spanOf(moved);
  return { box: moved, guides: axes.flatMap((axis) => [...linesAt(span, axis, pointsOf(span[axis]), helpers), ...gapsAt(span, axis, helpers)]) };
}

/** Only for a box that is not rotated, because its sides are not on the axes otherwise. */
export function snapResize<T extends Box>(box: T, resized: T, side: Side, { helpers, grid, near }: Snap): { box: T; guides: Guide[] } {
  if (box.angle) return { box: resized, guides: [] };
  const edge = sidePoint(resized, side);
  const fixed = sidePoint(resized, { x: -side.x, y: -side.y });
  let found: { axis: Axis; move: number } | undefined;
  for (const axis of AXES.filter((axis) => side[axis])) {
    const lines = helpers?.lines[axis].map(({ at }) => at - edge[axis]) ?? [];
    const move = smallest(lines, near) ?? smallest(gridMoves([edge[axis]], grid), near);
    if (move !== undefined && (!found || Math.abs(move) < Math.abs(found.move))) found = { axis, move };
  }
  if (!found) return { box: resized, guides: [] };
  const size = resized[SIZE[found.axis]];
  const scale = (size + found.move * side[found.axis]) / size;
  const snapped = resize(box, side, { x: fixed.x + side.x * resized.w * scale, y: fixed.y + side.y * resized.h * scale });
  const end = sidePoint(snapped, side);
  return { box: snapped, guides: helpers ? linesAt(spanOf(snapped), found.axis, [end[found.axis]], helpers) : [] };
}

const shift = <T extends Box>(boxes: T[], axis: Axis, by: number) => boxes.map((box) => ({ ...box, [axis]: box[axis] + by }));

/** Lines up items and groups: -1 is the start, 0 the centre and 1 the end. One alone lines up with the board. */
export function align<T extends Box>(units: T[][], axis: Axis, side: -1 | 0 | 1): T[] {
  const area = units.length > 1 ? boundsOf(units.flat()) : { x: BOARD.w / 2, y: BOARD.h / 2, ...BOARD };
  return units.flatMap((unit) => {
    const box = boundsOf(unit);
    return shift(unit, axis, area[axis] + (side * (area[SIZE[axis]] - box[SIZE[axis]])) / 2 - box[axis]);
  });
}

/** Makes the gaps equal. The first and the last stay where they are. */
export function spaceEvenly<T extends Box>(units: T[][], axis: Axis): T[] {
  const sorted = units.map((unit) => ({ unit, span: spanOf(boundsOf(unit))[axis] })).sort((a, b) => a.span[0] + a.span[1] - b.span[0] - b.span[1]);
  const room = sorted.at(-1)!.span[1] - sorted[0].span[0];
  const filled = sorted.reduce((total, { span }) => total + span[1] - span[0], 0);
  const gap = (room - filled) / (sorted.length - 1);
  let next = sorted[0].span[0];
  return sorted.flatMap(({ unit, span }) => {
    const moved = shift(unit, axis, next - span[0]);
    next += span[1] - span[0] + gap;
    return moved;
  });
}

/** Between -180 and 180 degrees. */
export const normalAngle = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Stops at every 45 degrees when the angle is within 4 degrees of it. */
export function snapAngle(angle: number) {
  const step = Math.round(angle / QUARTER) * QUARTER;
  return Math.abs(angle - step) < 0.07 ? step : angle;
}
