import { BoardItem } from "./lib";

/**
 * A group is only a shared `group` value. Its items stay next to each other in the list, so a group is one layer.
 * `openGroup` is the group that the user works inside. Its items count as single items.
 */

/** Splits the list into single items and groups, from back to front. */
export function unitsOf(items: BoardItem[], openGroup?: string | null) {
  const units: BoardItem[][] = [];
  for (const item of items) {
    const last = units.at(-1);
    if (item.group && item.group !== openGroup && last?.[0].group === item.group) last.push(item);
    else units.push([item]);
  }
  return units;
}

/** Puts the items together at the layer of the highest one, as one group. */
export function groupItems(items: BoardItem[], ids: string[], group: string) {
  const isIn = ({ id }: BoardItem) => ids.includes(id);
  const top = items.findLastIndex(isIn);
  const rest = (part: BoardItem[]) => part.filter((item) => !isIn(item));
  return [...rest(items.slice(0, top)), ...items.filter(isIn).map((item) => ({ ...item, group })), ...items.slice(top + 1)];
}

/** One item alone is not a group. */
export function dropSmallGroups(items: BoardItem[]) {
  const counts = new Map<string, number>();
  for (const { group } of items) if (group) counts.set(group, (counts.get(group) ?? 0) + 1);
  return items.map((item) => (item.group && counts.get(item.group) === 1 ? { ...item, group: undefined } : item));
}

/** Moves the selected items and groups one layer. Inside an open group, they stay in it. */
export function moveLayers(items: BoardItem[], ids: string[], step: 1 | -1, openGroup: string | null) {
  const units = unitsOf(items, openGroup);
  const isSelected = (unit: BoardItem[]) => ids.includes(unit[0].id);
  const order = units.map((_, i) => i);
  for (const i of step > 0 ? order.reverse() : order) {
    const next = units[i + step];
    if (!next || !isSelected(units[i]) || isSelected(next) || (openGroup && next[0].group !== openGroup)) continue;
    [units[i], units[i + step]] = [next, units[i]];
  }
  return units.flat();
}

/** Copies with their own ids. A copied group becomes a new group, and a copy inside an open group stays in it. */
export function copyWithNewIds(items: BoardItem[], openGroup?: string | null) {
  const groups = new Map<string, string>();
  return items.map((item) => {
    if (item.group && !groups.has(item.group)) groups.set(item.group, item.group === openGroup ? item.group : crypto.randomUUID());
    return { ...item, id: crypto.randomUUID(), group: item.group && groups.get(item.group) };
  });
}
