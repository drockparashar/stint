import { CSSProperties, ReactNode, memo, useEffect, useRef, useState } from "react";

import { Id } from "../convex/_generated/dataModel";
import { PAPER, SLOT, borderStyle, textStyle } from "./boardText";
import { BOARD, Box } from "./geometry";
import { Board, BoardItem, PictureItem, ShapeItem, TextItem } from "./lib";
import { SHAPES, artUrl } from "./library";

type Pictures = Board["pictures"];

/** How many screen pixels one board unit takes. */
function useScale() {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / BOARD.w));
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return [ref, scale] as const;
}

export const place = ({ x, y, w, h, angle }: Box): CSSProperties => ({
  left: x - w / 2,
  top: y - h / 2,
  width: w,
  height: h,
  rotate: `${angle}rad`,
});

const Picture = memo(function Picture(props: { item: PictureItem; picture?: Pictures[Id<"boardPictures">]; scale: number }) {
  const { item, picture, scale } = props;
  const url = item.art ? artUrl(item.art) : picture?.url;
  if (!url) {
    return (
      <p className="frame" style={{ background: SLOT, border: borderStyle(item) }}>
        Your photo
      </p>
    );
  }
  const at = `${item.focus.x * 100}% ${item.focus.y * 100}%`;
  return (
    <div className="crop-frame" style={{ border: borderStyle(item) }}>
      <img
        src={url}
        srcSet={picture?.smallUrl ? `${picture.smallUrl} 480w, ${url} 1600w` : undefined}
        sizes={`${Math.ceil(Math.max(item.w, item.h) * scale * (item.zoom ?? 1))}px`}
        alt=""
        draggable={false}
        style={{
          objectPosition: at,
          transform: item.zoom ? `scale(${item.zoom})` : undefined,
          transformOrigin: at,
          filter: item.hue ? `hue-rotate(${item.hue}deg)` : undefined,
        }}
      />
    </div>
  );
});

const Text = memo(function Text({ item }: { item: TextItem }) {
  return (
    <p className="words" style={textStyle(item)}>
      {item.text}
    </p>
  );
});

const Shape = ({ item }: { item: ShapeItem }) => (
  <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <path d={SHAPES[item.shape]?.path} fill={item.colour} />
  </svg>
);

/** What a screen reader calls an item. */
const labelOf = (item: BoardItem) => {
  if (item.kind === "text") return item.text;
  if (item.kind === "shape") return SHAPES[item.shape]?.name;
  return item.art?.split(".")[0].replaceAll("-", " ") ?? (item.picture ? "Picture" : "Empty frame");
};

/** The paper and its items. It is always laid out at 1600 by 1000 and then scaled, so it looks the same on every screen. */
export function BoardView(props: {
  items: BoardItem[];
  pictures?: Pictures;
  paper?: string;
  grid?: number;
  onFocusItem?: (id: string) => void;
  /** Makes each item a button. */
  onPickItem?: (item: BoardItem) => void;
  /** Whose animation runs. */
  playing?: "all" | (string & {});
  /** Is not drawn, because the cropper shows it. */
  hiddenId?: string;
  /** Takes the place of one text while it is edited. */
  editor?: { id: string; field: ReactNode };
  /** Drawn above the paper, at the same scale. */
  children?: ReactNode;
}) {
  const [ref, scale] = useScale();
  const { editor, onFocusItem, onPickItem, playing } = props;
  return (
    <div ref={ref} className="board" style={{ "--scale": scale } as CSSProperties}>
      <div className="paper" style={{ background: props.paper ?? PAPER }}>
        <div className="units">
          {props.grid && <div className="grid" style={{ backgroundSize: `${props.grid}px ${props.grid}px` }} />}
          {props.items.map((item, i) => (
            <div
              key={item.id}
              className="item"
              data-item={item.id}
              style={{ ...place(item), visibility: item.id === props.hiddenId ? "hidden" : undefined }}
              {...(onFocusItem && {
                tabIndex: 0,
                "aria-label": labelOf(item),
                role: "img",
                onFocus: () => onFocusItem(item.id),
              })}
              {...(onPickItem && {
                tabIndex: 0,
                "aria-label": `Add ${labelOf(item)}`,
                role: "button",
                onClick: () => onPickItem(item),
                onKeyDown: (event) => event.key === "Enter" && onPickItem(item),
              })}
            >
              <div
                className={item.animation && (playing === "all" || playing === item.id) ? item.animation : undefined}
                style={{ animationDelay: playing === "all" ? `${Math.min(i, 30) * 60}ms` : undefined }}
              >
                {item.kind === "picture" && <Picture item={item} picture={item.picture && props.pictures?.[item.picture]} scale={scale} />}
                {item.kind === "shape" && <Shape item={item} />}
                {item.kind === "text" && (editor?.id === item.id ? editor.field : <Text item={item} />)}
              </div>
            </div>
          ))}
        </div>
      </div>
      {props.children && <div className="units above">{props.children}</div>}
    </div>
  );
}
