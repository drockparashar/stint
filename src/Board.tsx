import { useConvex, useQuery } from "convex/react";
import { ChangeEvent, PointerEvent, ReactNode, useEffect, useRef, useState } from "react";

import { api } from "../convex/_generated/api";
import { BoardView, place } from "./BoardView";
import { Crop, CropControls, Cropper } from "./Cropper";
import { useIsWide } from "./Habits";
import { Colours, Down, ItemStyles, SIZE, SelectionStyles, Style } from "./ItemStyles";
import { Shelf } from "./Shelf";
import { useBoardActions, useDownload, useToast } from "./actions";
import { FONTS_URL, PAPER, PLACEHOLDER, fitText, textStyle } from "./boardText";
import { cropItem, cropOf } from "./crop";
import {
  Axis,
  BOARD,
  Box,
  Guide,
  Helpers,
  Point,
  SIDES,
  Side,
  align,
  boundsOf,
  follow,
  helpersFor,
  isTouching,
  normalAngle,
  resize,
  sidePoint,
  snapAngle,
  snapMove,
  snapResize,
  spaceEvenly,
} from "./geometry";
import { copyWithNewIds, dropSmallGroups, groupItems, moveLayers, unitsOf } from "./groups";
import { Board, BoardItem, PictureItem } from "./lib";
import { SHAPES, artUrl } from "./library";
import { copyItems } from "./looks";
import { Opened, openPicture, uploadPicture } from "./pictures";
import { shareUrl } from "./sharing";
import { Icon, Menu } from "./ui";

const GRID_SIZES = [25, 50, 100];
const SNAP_PIXELS = 8;
const DRAG_PIXELS = 3; // a shorter move is a click
const MAX_UNDO = 50;
const MAX_TEXT = 1000; // the same as in convex/boards.ts
const NEW_PICTURE = 560;
const NEW_ART = 420;
const CENTRE = { x: BOARD.w / 2, y: BOARD.h / 2 };
const PAPERS = ["#fbf6ee", "#ffffff", "#f4f1ec", "#f3e2a0", "#d9b8a6", "#ffe3dc", "#e9c9d3", "#c8b6f0", "#a3c6e6", "#a6d3ae", "#33402c", "#2b1a33"];
const PLAY_MS = 4000; // longer than the last animation of a full board needs

const emptyFrame = (item?: BoardItem) => (item?.kind === "picture" && !item.picture && !item.art ? item : undefined);

/** What one undo step brings back. */
type Snapshot = { items: BoardItem[]; paper: string };
type Upload = Opened & { item: Omit<PictureItem, "picture"> };
type Draft = {
  items: BoardItem[];
  guides: Guide[];
  /** The box around several items while they turn or scale together. */
  box?: Box;
};
type Drag = {
  /** The selected item, or the box around the selected items. */
  box: Box;
  members: BoardItem[];
  kind: "move" | "rotate" | Side;
  start: Point;
  /** From the pointer to the middle of the handle, so that the item does not jump on the first move. */
  offset: Point;
  helpers: Helpers;
  hasMoved: boolean;
  /** Runs on release when the pointer did not move. */
  onClick?: () => void;
};
/** A box that the user draws on empty paper, and what was selected before it. */
type Lasso = { start: Point; box?: Box; before: string[] };

function Editor({ board, name }: { board: Board; name: ReactNode }) {
  const convex = useConvex();
  const toast = useToast();
  const { copyLink, edit, stopSharing } = useBoardActions();
  const download = useDownload();
  const { _id: id, grid, pictures } = board;
  const paper = board.paper ?? PAPER;
  const hasGuides = grid.hasGuides ?? true;
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [openGroup, setOpenGroup] = useState<string | null>(null); // the group that the user works inside
  const [lasso, setLasso] = useState<Lasso | null>(null);
  const [crop, setCrop] = useState<Crop | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [playing, setPlaying] = useState<string | undefined>("all");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [history, setHistory] = useState<{ past: Snapshot[]; future: Snapshot[] }>({ past: [], future: [] });
  const [paperPreview, setPaperPreview] = useState<string | null>(null);
  const [hasShelf, setHasShelf] = useState(false);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const canvas = useRef<HTMLDivElement>(null);
  const filePicker = useRef<HTMLInputElement>(null);
  const drag = useRef<Drag | null>(null);
  const latest = useRef<Draft | null>(null); // the release can come before React has drawn the last move
  const saved = useRef(board.items); // for an upload, which ends much later than it starts
  saved.current = board.items;
  const beforeTyping = useRef<BoardItem[] | null>(null); // typing saves many times, but it is one undo step

  const withItems = (all: BoardItem[], changed: BoardItem[]) => all.map((item) => changed.find(({ id }) => id === item.id) ?? item);
  const items = draft ? withItems(board.items, draft.items) : board.items;
  const members = items.filter((item) => selectedIds.includes(item.id));
  const selected = members.length === 1 ? members[0] : undefined;
  const selectedUnits = unitsOf(members, openGroup);

  const select = (ids: string[], group: string | null = null) => {
    setSelectedIds(ids);
    setOpenGroup(group);
  };
  const groupIds = (group: string, all = saved.current) => all.filter((item) => item.group === group).map(({ id }) => id);
  /** The item alone, or its whole group. */
  const unitIds = (item: BoardItem, all: BoardItem[]) =>
    item.group && item.group !== openGroup ? groupIds(item.group, all) : [item.id];

  const commit = (next: BoardItem[], before = saved.current, nextPaper = paper) => {
    setHistory(({ past }) => ({ past: [...past, { items: before, paper }].slice(-MAX_UNDO), future: [] }));
    void edit({ id, items: dropSmallGroups(next), paper: nextPaper });
  };
  const show = (next: Draft | null) => {
    latest.current = next;
    setDraft(next);
  };
  /** Saves the draft, and returns the items as they are then. */
  const commitDraft = () => {
    const changed = latest.current?.items;
    const before = beforeTyping.current ?? saved.current;
    beforeTyping.current = null;
    setEditingId(null);
    const typedIn = saved.current.find((item) => item.id === editingId)?.group;
    if (typedIn && !openGroup) select(groupIds(typedIn)); // or the next drag would pull one item out of the group
    show(null);
    if (!changed) return saved.current;
    const next = withItems(saved.current, changed).filter((item) => item.kind !== "text" || item.text.trim());
    commit(next, before);
    return next;
  };
  const undo = () => {
    const previous = history.past.at(-1);
    if (!previous) return;
    setHistory({ past: history.past.slice(0, -1), future: [{ items: board.items, paper }, ...history.future] });
    void edit({ id, ...previous });
  };
  const redo = () => {
    const next = history.future[0];
    if (!next) return;
    setHistory({ past: [...history.past, { items: board.items, paper }], future: history.future.slice(1) });
    void edit({ id, ...next });
  };
  const remove = () => commit(board.items.filter((item) => !selectedIds.includes(item.id)));
  const duplicate = () => {
    const copies = copyWithNewIds(members, openGroup).map((copy) => ({ ...copy, x: copy.x + 40, y: copy.y + 40 }));
    const isPartOf = (item: BoardItem) => !openGroup && !!item.group && members.some(({ group }) => group === item.group);
    const top = board.items.findLastIndex((item) => selectedIds.includes(item.id) || isPartOf(item)); // never in the middle of a group
    commit(board.items.toSpliced(top + 1, 0, ...copies));
    setSelectedIds(copies.map((copy) => copy.id));
  };
  const layered = (step: 1 | -1) => moveLayers(board.items, selectedIds, step, openGroup);
  const canMoveLayer = (step: 1 | -1) => layered(step).some((item, i) => item !== board.items[i]);
  const moveLayer = (step: 1 | -1) => canMoveLayer(step) && commit(layered(step));

  const group = () => {
    if (selectedUnits.length < 2 || openGroup) return;
    commit(groupItems(board.items, selectedIds, crypto.randomUUID()));
  };
  const ungroup = () => {
    if (!openGroup && members.some((item) => item.group)) commit(withItems(board.items, members.map((item) => ({ ...item, group: undefined }))));
  };
  const alignTo = (axis: Axis, side: -1 | 0 | 1) => commit(withItems(board.items, align(selectedUnits, axis, side)));
  const space = (axis: Axis) => commit(withItems(board.items, spaceEvenly(selectedUnits, axis)));

  const restyle = async (style: Style) => {
    if (!selected) return;
    show(null);
    if (style.font) await document.fonts.load(`40px "${style.font}"`).catch(() => {}); // or its height is wrong
    const item = saved.current.find(({ id }) => id === selected.id);
    if (!item) return;
    const next = { ...item, ...style } as BoardItem;
    commit(withItems(saved.current, [next.kind === "text" ? fitText(next) : next]));
    if (style.animation) setPlaying(item.id);
  };
  const preview = (style: Style) => {
    const next = { ...selected, ...style } as BoardItem;
    show({ items: [next.kind === "text" ? fitText(next) : next], guides: [] });
  };

  const startTyping = (textId: string, all = saved.current) => {
    beforeTyping.current = all;
    setEditingId(textId);
  };
  const addText = (text?: string, { x, y } = CENTRE) => {
    const look = { font: "Instrument Serif", size: text && text.length > 60 ? 36 : 96, align: "left", colour: "#2b2420" } as const;
    const item = fitText({ id: crypto.randomUUID(), kind: "text", x, y, w: 600, h: 0, angle: 0, text: text ?? PLACEHOLDER, ...look });
    const next = [...saved.current, { ...item, y }]; // its middle goes to the given place
    commit(next);
    select([item.id]);
    if (!text) startTyping(item.id, next);
  };
  const startCrop = (item: PictureItem) => {
    const image = canvas.current!.querySelector<HTMLImageElement>(`[data-item="${item.id}"] img`);
    if (!image?.naturalWidth) return;
    const url = item.art ? artUrl(item.art) : pictures[item.picture!].url!;
    setCrop({ id: item.id, url, hue: item.hue, ratio: "Free", ...cropOf(item, { w: image.naturalWidth, h: image.naturalHeight }) });
  };
  const finishCrop = () => {
    const item = saved.current.find(({ id }) => id === crop?.id);
    if (crop && item?.kind === "picture") commit(withItems(saved.current, [cropItem(item, crop.full, crop.rect)]));
    setCrop(null);
  };
  const openItem = (item: BoardItem) => {
    if (item.kind === "text") startTyping(item.id);
    else if (emptyFrame(item)) filePicker.current!.click();
    else if (item.kind === "picture") startCrop(item);
  };
  /** Goes inside the group first. A text or an empty frame opens at once, and the group stays closed. */
  const openAt = (item?: BoardItem) => {
    if (!item) return;
    const isInside = !item.group || item.group === openGroup;
    const opensAtOnce = item.kind === "text" || !!emptyFrame(item);
    if (!isInside) select([item.id], opensAtOnce ? null : item.group);
    if (isInside || opensAtOnce) openItem(item);
  };

  const add = (added: BoardItem[], newPaper?: string) => {
    commit([...saved.current, ...added], undefined, newPaper);
    select(unitsOf(added).length === 1 ? added.map((item) => item.id) : []);
  };
  const addArt = async (art: string, { x, y } = CENTRE) => {
    const image = new Image();
    image.src = artUrl(art);
    await image.decode();
    const scale = NEW_ART / Math.max(image.naturalWidth, image.naturalHeight);
    const size = { w: image.naturalWidth * scale, h: image.naturalHeight * scale };
    add([{ id: crypto.randomUUID(), kind: "picture", art, x, y, ...size, angle: 0, focus: { x: 0.5, y: 0.5 } }]);
  };
  const addShape = (shape: string) => {
    const { w, h, colour = "#e8abc4" } = SHAPES[shape];
    add([{ id: crypto.randomUUID(), kind: "shape", shape, colour, ...CENTRE, w, h, angle: 0 }]);
  };

  const toBoard = (event: { clientX: number; clientY: number }): Point => {
    const rect = canvas.current!.querySelector(".board")!.getBoundingClientRect();
    const scale = rect.width / BOARD.w;
    return { x: (event.clientX - rect.left) / scale, y: (event.clientY - rect.top) / scale };
  };

  /** The first picture fills the frame, if there is one. */
  const addFiles = async (files: File[], at = CENTRE, frame?: PictureItem) => {
    const opened = await Promise.all(files.map((file) => openPicture(file).catch(() => null)));
    if (opened.includes(null)) toast({ text: "This browser cannot open that picture. Try a JPEG or a PNG." });
    const added = opened.flatMap((one, i): Upload[] => {
      if (!one) return [];
      if (frame && one === opened.find(Boolean)) return [{ ...one, item: frame }];
      const { naturalWidth, naturalHeight } = one.image;
      const scale = Math.min(1, NEW_PICTURE / Math.max(naturalWidth, naturalHeight));
      const box = { x: at.x + i * 40, y: at.y + i * 40, w: naturalWidth * scale, h: naturalHeight * scale, angle: 0 };
      return [{ ...one, item: { ...box, id: crypto.randomUUID(), kind: "picture", focus: { x: 0.5, y: 0.5 } } }];
    });
    if (!added.length) return;
    setUploads((previous) => [...previous, ...added]);
    const done = await Promise.all(
      added.map(async (upload) => {
        try {
          const picture = await uploadPicture(convex, id, upload);
          return picture ? [{ ...upload.item, picture }] : [];
        } catch (error) {
          console.error(error);
          return [];
        }
      }),
    );
    const ready = done.flat();
    if (ready.length < added.length) toast({ text: "A picture did not upload. Try again." });
    if (ready.length) {
      const isInFrame = ({ id }: BoardItem) => id === frame?.id && saved.current.some((item) => item.id === id);
      const filled = withItems(saved.current, ready.filter(isInFrame));
      commit([...filled, ...ready.filter((item) => !isInFrame(item))]);
      const last = ready.at(-1)!;
      select(unitIds(last, saved.current), openGroup);
    }
    setUploads((previous) => previous.filter((upload) => !added.includes(upload)));
    for (const { url } of added) URL.revokeObjectURL(url);
  };

  const takeFiles = (data: DataTransfer | null, at?: Point, frame?: BoardItem) => {
    const library = new URL(artUrl(""), location.href).href;
    const dragged = data?.getData("text/uri-list");
    if (dragged?.startsWith(library)) return void addArt(dragged.slice(library.length), at);
    const files = [...(data?.files ?? [])].filter((file) => file.type.startsWith("image/"));
    const text = data?.getData("text/plain").trim();
    if (files.length) void addFiles(files, at, emptyFrame(frame));
    else if (data?.types.includes("text/uri-list") || /<img/i.test(data?.getData("text/html") ?? "")) {
      toast({ text: "That site gave only a link. Copy the picture itself, then paste it here." });
    } else if (text) addText(text.slice(0, MAX_TEXT), at);
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button) return;
    const target = event.target as HTMLElement;
    if (target.closest("textarea")) return;
    if (crop) return finishCrop();
    const current = commitDraft(); // a size or a text that is not saved yet
    const handle = target.closest<HTMLElement>("[data-handle]")?.dataset.handle;
    const pressedId = target.closest<HTMLElement>("[data-item]")?.dataset.item;
    const pressed = current.find((item) => item.id === pressedId);
    const start = toBoard(event);
    event.currentTarget.setPointerCapture(event.pointerId);

    let ids = selectedIds;
    let onClick: Drag["onClick"];
    if (!handle) {
      const unit = pressed ? unitIds(pressed, current) : [];
      const isSelected = !!pressed && unit.every((id) => ids.includes(id));
      // A press on a selected item can be the start of a drag, so its click waits for the release
      if (isSelected && event.shiftKey) onClick = () => setSelectedIds(ids.filter((id) => !unit.includes(id)));
      else if (isSelected && ids.length > unit.length) onClick = () => select(unit);
      else if (!isSelected) ids = event.shiftKey ? [...ids, ...unit] : unit;
      select(ids, pressed?.group === openGroup ? openGroup : null);
      if (!pressed) return setLasso({ start, before: ids });
    }

    const members = current.filter((item) => ids.includes(item.id));
    const box = members.length === 1 ? members[0] : boundsOf(members);
    let kind: Drag["kind"] = "move";
    let offset = { x: 0, y: 0 };
    if (handle === "rotate") kind = "rotate";
    else if (handle) {
      kind = SIDES[Number(handle)];
      const middle = sidePoint(box, kind);
      offset = { x: middle.x - start.x, y: middle.y - start.y };
    }
    drag.current = {
      box,
      members,
      kind,
      start,
      offset,
      helpers: helpersFor(current.filter((item) => !ids.includes(item.id))),
      hasMoved: false,
      onClick,
    };
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const pointer = toBoard(event);
    if (lasso) {
      const { start, before } = lasso;
      const size = { w: Math.abs(pointer.x - start.x), h: Math.abs(pointer.y - start.y) };
      const box = { x: (pointer.x + start.x) / 2, y: (pointer.y + start.y) / 2, ...size, angle: 0 };
      const touched = board.items.filter((item) => isTouching(item, box)).flatMap((item) => unitIds(item, board.items));
      setLasso({ ...lasso, box });
      setSelectedIds([...new Set([...before, ...touched])]);
      return;
    }
    const current = drag.current;
    if (!current) return;
    const { box, members, kind, start, offset } = current;
    const move = { x: pointer.x - start.x, y: pointer.y - start.y };
    const scale = canvas.current!.querySelector(".board")!.clientWidth / BOARD.w;
    if (!current.hasMoved && Math.hypot(move.x, move.y) * scale < DRAG_PIXELS) return;
    current.hasMoved = true;
    const isFree = event.metaKey || event.ctrlKey;
    const snap = {
      helpers: hasGuides && !isFree ? current.helpers : undefined,
      grid: grid.isSnapping && !isFree ? grid.size : undefined,
      near: SNAP_PIXELS / scale,
    };
    /** Shows the selection as it is when its box goes to another place, size or angle. */
    const showBox = (to: Box, guides: Guide[] = []) => {
      if (members.length === 1) show({ items: [to as BoardItem], guides });
      else show({ items: members.map((item) => follow(item, box, to)), guides, box: to });
    };

    if (kind === "move") {
      const axes: Axis[] = !event.shiftKey ? ["x", "y"] : Math.abs(move.x) > Math.abs(move.y) ? ["x"] : ["y"]; // Shift keeps it straight
      const moved = { ...box };
      for (const axis of axes) moved[axis] += move[axis];
      const snapped = snapMove(moved, snap, axes);
      showBox(snapped.box, snapped.guides);
    } else if (kind === "rotate") {
      const turned = box.angle + Math.atan2(pointer.y - box.y, pointer.x - box.x) - Math.atan2(start.y - box.y, start.x - box.x);
      const angle = normalAngle(turned);
      showBox({ ...box, angle: isFree ? angle : snapAngle(angle) });
    } else {
      const resized = resize(box, kind, { x: pointer.x + offset.x, y: pointer.y + offset.y });
      const snapped = snapResize(box, resized, kind, snap);
      // A corner scales the words. A side only changes where they wrap.
      const wordScale = kind.y ? snapped.box.w / box.w : 1;
      const sizes = members.flatMap((item) => (item.kind === "text" ? item.size * wordScale : []));
      if (sizes.some((size) => size < SIZE.min || size > SIZE.max)) return;
      showBox(snapped.box, snapped.guides);
      const fitted = latest.current!.items.map((item) =>
        item.kind === "text" ? fitText({ ...item, size: item.size * wordScale }, kind.y === -1 ? 1 : -1) : item,
      );
      show({ ...latest.current!, items: fitted });
    }
  };

  const handlePointerEnd = () => {
    setLasso(null);
    const click = drag.current && !drag.current.hasMoved && drag.current.onClick;
    drag.current = null;
    if (click) click();
    commitDraft();
  };

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => setPlaying(undefined), PLAY_MS);
    return () => clearTimeout(timer);
  }, [playing]);

  // Saves after a pause, so that a closed tab loses at most the last second of typing
  const [typing] = editingId && draft ? draft.items : [];
  const typed = typing?.kind === "text" && typing.text.trim() ? typing : undefined;
  useEffect(() => {
    if (!typed) return;
    const timer = setTimeout(() => void edit({ id, items: withItems(saved.current, [typed]) }), 1000);
    return () => clearTimeout(timer);
  }, [typed]);

  useEffect(() => {
    const isTyping = (event: Event) => !!(event.target as HTMLElement).closest?.("input, textarea");
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTyping(event) || drag.current || lasso) return;
      if (crop) {
        if (event.key === "Escape") setCrop(null);
        if (event.key === "Enter" && !(event.target as HTMLElement).closest("button, a, summary")) finishCrop();
        return;
      }
      const hasMod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      if (hasMod && key === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      }
      if (hasMod && key === "a") {
        event.preventDefault();
        select(board.items.map((item) => item.id));
      }
      if (!members.length) return;
      if (hasMod && key === "g") {
        event.preventDefault();
        if (event.shiftKey) ungroup();
        else group();
      }
      if (hasMod && key === "d") {
        event.preventDefault();
        duplicate();
      }
      if (hasMod || event.altKey) return;
      if (key === "delete" || key === "backspace") {
        event.preventDefault();
        remove();
      }
      if (key === "enter" && !(event.target as HTMLElement).closest("button, a, summary, label")) {
        event.preventDefault();
        if (selectedUnits.length === 1) openAt(members.at(-1));
      }
      if (key === "]") moveLayer(1);
      if (key === "[") moveLayer(-1);
      if (key === "escape") {
        select(openGroup ? groupIds(openGroup) : []); // one step out
      }
      if (key.startsWith("arrow")) {
        event.preventDefault();
        const step = event.shiftKey ? 10 : 1;
        const x = key === "arrowright" ? step : key === "arrowleft" ? -step : 0;
        const y = key === "arrowdown" ? step : key === "arrowup" ? -step : 0;
        show({ items: members.map((item) => ({ ...item, x: item.x + x, y: item.y + y })), guides: [] });
      }
    };
    // A held arrow key moves many times and saves once
    const onKeyUp = (event: KeyboardEvent) => event.key.startsWith("Arrow") && !drag.current && commitDraft();
    const onPaste = (event: ClipboardEvent) => !isTyping(event) && takeFiles(event.clipboardData, undefined, members.find(emptyFrame));
    addEventListener("keydown", onKeyDown);
    addEventListener("keyup", onKeyUp);
    addEventListener("paste", onPaste);
    return () => {
      removeEventListener("keydown", onKeyDown);
      removeEventListener("keyup", onKeyUp);
      removeEventListener("paste", onPaste);
    };
  });

  const handlePick = (event: ChangeEvent<HTMLInputElement>) => {
    void addFiles([...event.target.files!], undefined, emptyFrame(members.find(emptyFrame)));
    event.target.value = ""; // so that the same file can be picked again
  };

  const hasHandles = !editingId && !lasso && !crop;
  const box = selected ?? (members.length ? (draft?.box ?? boundsOf(members)) : undefined);
  const gridIs = (change: Partial<typeof grid>) => void edit({ id, grid: { ...grid, ...change } });
  return (
    <>
      <div className="top row">
        {name}
        {crop && <CropControls crop={crop} onChange={setCrop} onCancel={() => setCrop(null)} onDone={finishCrop} />}
        {selected && !crop && (
          <ItemStyles
            item={selected}
            saved={board.items.find((item) => item.id === selected.id)!}
            onPreview={preview}
            onChange={(style) => void restyle(style)}
            onKeep={commitDraft}
            onAlign={alignTo}
            onCrop={() => openItem(selected)}
          />
        )}
        {members.length > 1 && (
          <SelectionStyles
            count={selectedUnits.length}
            hasGroup={!openGroup && members.some((item) => item.group)}
            onAlign={alignTo}
            onSpace={space}
            onGroup={group}
            onUngroup={ungroup}
          />
        )}
      </div>
      <div
        ref={canvas}
        className="canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onLostPointerCapture={handlePointerEnd}
        onDoubleClick={(event) => {
          if (crop) return;
          // The pointer is captured, so the event itself does not know the item
          const target = document.elementFromPoint(event.clientX, event.clientY);
          const itemId = target?.closest<HTMLElement>("[data-item]")?.dataset.item;
          if (!event.shiftKey && !target?.closest("textarea")) openAt(board.items.find((item) => item.id === itemId));
        }}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          const itemId = (event.target as HTMLElement).closest<HTMLElement>("[data-item]")?.dataset.item;
          takeFiles(event.dataTransfer, toBoard(event), board.items.find((item) => item.id === itemId));
        }}
      >
        <BoardView
          items={items}
          pictures={pictures}
          paper={paperPreview ?? paper}
          grid={grid.isShown ? grid.size : undefined}
          onFocusItem={(focused) => {
            const item = board.items.find(({ id }) => id === focused);
            if (item && !drag.current && !selectedIds.includes(focused)) select(unitIds(item, board.items), item.group === openGroup ? openGroup : null);
          }}
          playing={playing}
          hiddenId={crop?.id}
          editor={
            selected?.kind === "text" && editingId === selected.id
              ? {
                  id: editingId,
                  field: (
                    <textarea
                      className="words"
                      style={textStyle(selected)}
                      value={selected.text}
                      maxLength={MAX_TEXT}
                      placeholder={PLACEHOLDER}
                      aria-label="Text"
                      autoFocus
                      onFocus={(event) => event.target.select()}
                      onChange={(event) => show({ items: [fitText({ ...selected, text: event.target.value })], guides: [] })}
                      onKeyDown={(event) => event.key === "Escape" && event.currentTarget.blur()}
                      onBlur={commitDraft}
                    />
                  ),
                }
              : undefined
          }
        >
          {uploads.map(({ url, item }) => (
            <img key={item.id} className="upload" src={url} alt="Uploading" style={place(item)} />
          ))}
          {draft?.guides.map(({ axis, at, from, to, gap }) => {
            // A line runs along the other axis, and a gap along its own
            const runs = (axis === "x") === !gap ? { left: at, top: from, height: to - from } : { top: at, left: from, width: to - from };
            return (
              <div key={`${axis} ${at} ${from} ${!!gap}`} className={gap ? `guide gap ${axis}` : `guide ${axis}`} style={runs}>
                {gap && <span>{Math.round(gap)}</span>}
              </div>
            );
          })}
          {lasso?.box && <div className="lasso" style={place(lasso.box)} />}
          {members.length > 1 && members.map((item) => <div key={item.id} className="member" style={place(item)} />)}
          {crop && <Cropper crop={crop} onChange={(rect) => setCrop({ ...crop, rect })} />}
          {box && !crop && (
            <div className="selection" style={place(box)}>
              {hasHandles &&
                SIDES.map(
                  (side, i) =>
                    // The words decide the height of a text. A picture and several items only scale, and a crop cuts a picture.
                    ((side.x !== 0 && side.y !== 0) ||
                      selected?.kind === "shape" ||
                      emptyFrame(selected) ||
                      (selected?.kind === "text" && side.x !== 0)) && (
                      <i
                        key={i}
                        data-handle={i}
                        className={side.x && side.y ? (side.x === side.y ? "nwse" : "nesw") : side.x ? "ew" : "ns"}
                        style={{ left: `${(side.x + 1) * 50}%`, top: `${(side.y + 1) * 50}%` }}
                      />
                    ),
                )}
              {hasHandles && <i data-handle="rotate" className="turn" />}
            </div>
          )}
        </BoardView>
      </div>
      <div className="controls row" inert={!!crop}>
        <label className="button">
          Add pictures
          <input ref={filePicker} className="hidden" type="file" accept="image/*" multiple onChange={handlePick} />
        </label>
        <button className="quiet" onClick={() => addText()}>
          Add text
        </button>
        <button className="quiet" aria-pressed={hasShelf} onClick={() => setHasShelf(!hasShelf)}>
          Art
        </button>
        <button className="ghost" disabled={!history.past.length} onClick={undo}>
          Undo
        </button>
        <button className="ghost" disabled={!history.future.length} onClick={redo}>
          Redo
        </button>
        {!!members.length && (
          <>
            <button className="ghost" aria-label="Move back" disabled={!canMoveLayer(-1)} onClick={() => moveLayer(-1)}>
              Back
            </button>
            <button className="ghost" aria-label="Move forward" disabled={!canMoveLayer(1)} onClick={() => moveLayer(1)}>
              Forward
            </button>
            <button className="ghost" onClick={duplicate}>
              Duplicate
            </button>
            <button className="ghost danger" onClick={remove}>
              Delete
            </button>
          </>
        )}
        <div className="end row">
          <Menu className="up right-edge" name="Paper colour" label={<Down>Paper</Down>}>
            <Colours
              colours={PAPERS}
              value={paperPreview ?? paper}
              onPreview={setPaperPreview}
              onPick={(colour) => {
                setPaperPreview(null);
                commit(saved.current, undefined, colour);
              }}
            />
          </Menu>
          <Menu className="up right-edge" name="Grid" label={<Down>Grid</Down>}>
            <button aria-pressed={hasGuides} onClick={() => gridIs({ hasGuides: !hasGuides })}>
              Helper lines
            </button>
            <button aria-pressed={grid.isShown} onClick={() => gridIs({ isShown: !grid.isShown })}>
              Show grid
            </button>
            <button aria-pressed={grid.isSnapping} onClick={() => gridIs({ isSnapping: !grid.isSnapping })}>
              Snap to grid
            </button>
            <hr />
            {GRID_SIZES.map((size, i) => (
              <button key={size} aria-pressed={grid.size === size} onClick={() => gridIs({ size })}>
                {["Small", "Medium", "Large"][i]} squares
              </button>
            ))}
          </Menu>
          <Menu
            className="up right-edge share-menu"
            name="Share"
            label={
              <>
                <Icon name="share-out" /> <span>Share</span>
              </>
            }
          >
            <p className="dim">Anyone with the link can see this board and your username. Only you can change it.</p>
            {board.shareKey && <input readOnly value={shareUrl(board.shareKey)} aria-label="Link" onFocus={(event) => event.target.select()} />}
            <button onClick={() => void copyLink(board)}>{board.shareKey ? "Copy link" : "Share with a link"}</button>
            {board.shareKey && <button onClick={() => void stopSharing(id)}>Stop sharing</button>}
            <hr />
            <button aria-label="Download" onClick={() => void download(board)}>
              Download as a picture
            </button>
          </Menu>
        </div>
      </div>
      {hasShelf && (
        <Shelf
          onAddItems={async (items) => add(await copyItems(items))}
          onAddLook={async (look) => add(await copyItems(look.items), look.paper)}
          onAddArt={(file) => void addArt(file)}
          onAddShape={addShape}
          onClose={() => setHasShelf(false)}
        />
      )}
    </>
  );
}

export function BoardPage({ id }: { id: string }) {
  const board = useQuery(api.boards.get, { id });
  const { edit } = useBoardActions();
  const isWide = useIsWide();
  if (board === undefined) return null;
  if (!board) {
    return (
      <p>
        This board does not exist. <a href="#/boards">See your boards</a>
      </p>
    );
  }
  const canEdit = isWide && !board.sharedBy;
  const name = (
    <input
      key={board.name}
      className="title"
      defaultValue={board.name}
      readOnly={!canEdit}
      maxLength={60}
      autoComplete="off"
      aria-label="Board name"
      onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
      onBlur={(event) => {
        const name = event.target.value.trim();
        if (name && name !== board.name) void edit({ id: board._id, name });
        else event.target.value = board.name;
      }}
    />
  );
  return (
    <section className="board-page">
      <link rel="stylesheet" href={FONTS_URL} />
      {canEdit ? (
        <Editor board={board} name={name} />
      ) : (
        <>
          {name}
          {board.sharedBy && <p className="dim">Shared by {board.sharedBy}</p>}
          <BoardView items={board.items} pictures={board.pictures} paper={board.paper} playing="all" />
        </>
      )}
    </section>
  );
}
