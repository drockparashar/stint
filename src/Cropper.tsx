import { PointerEvent, useRef } from "react";

import { place } from "./BoardView";
import { RATIOS, Ratio, Rect, moveRect, resizeRect, shapeRect } from "./crop";
import { BOARD, Box, Point, SIDES, Side, rotate } from "./geometry";

export type Crop = {
  id: string;
  url: string;
  hue?: number;
  /** The whole picture on the board. */
  full: Box;
  rect: Rect;
  ratio: Ratio;
};

const ratioOf = ({ ratio, full }: Crop) => (ratio === "Original" ? full.w / full.h : RATIOS[ratio]);

/** The whole picture, dark outside the part that stays. Lies above the board, in board units. */
export function Cropper({ crop, onChange }: { crop: Crop; onChange: (rect: Rect) => void }) {
  const drag = useRef<{ start: Point; rect: Rect; side?: Side } | null>(null);
  const { full, rect, url, hue } = crop;
  const ratio = ratioOf(crop);
  const part = { left: rect.x, top: rect.y, width: rect.w, height: rect.h };

  const handleDown = (event: PointerEvent<HTMLDivElement>) => {
    event.stopPropagation(); // the board under it must not select or move anything
    const target = event.target as HTMLElement;
    const handle = target.closest<HTMLElement>("[data-side]")?.dataset.side;
    if (!event.isPrimary || event.button || !target.closest(".part")) return;
    drag.current = { start: { x: event.clientX, y: event.clientY }, rect, side: handle ? SIDES[Number(handle)] : undefined };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const handleMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    event.stopPropagation();
    const { start, rect, side } = drag.current;
    const scale = event.currentTarget.closest(".board")!.clientWidth / BOARD.w;
    const by = rotate({ x: (event.clientX - start.x) / scale, y: (event.clientY - start.y) / scale }, -full.angle);
    onChange(side ? resizeRect(rect, side, by, full, ratio) : moveRect(rect, by, full));
  };

  return (
    <div
      className="cropper"
      style={place(full)}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onLostPointerCapture={(event) => {
        event.stopPropagation();
        drag.current = null;
      }}
    >
      <div className="whole">
        <img src={url} alt="" draggable={false} style={{ filter: hue ? `hue-rotate(${hue}deg)` : undefined }} />
        <div className="shade" style={part} />
      </div>
      <div className="part selection" style={part}>
        {SIDES.map(
          (side, i) =>
            // A side alone would break a fixed shape
            (!ratio || (side.x !== 0 && side.y !== 0)) && (
              <i
                key={i}
                data-side={i}
                className={side.x && side.y ? (side.x === side.y ? "nwse" : "nesw") : side.x ? "ew" : "ns"}
                style={{ left: `${(side.x + 1) * 50}%`, top: `${(side.y + 1) * 50}%` }}
              />
            ),
        )}
      </div>
    </div>
  );
}

export function CropControls(props: { crop: Crop; onChange: (crop: Crop) => void; onCancel: () => void; onDone: () => void }) {
  const { crop, onChange, onCancel, onDone } = props;
  const pick = (ratio: Ratio) => {
    const shape = ratioOf({ ...crop, ratio });
    onChange({ ...crop, ratio, rect: shape ? shapeRect(crop.rect, shape, crop.full) : crop.rect });
  };
  const whole = { x: 0, y: 0, w: crop.full.w, h: crop.full.h };
  return (
    <div className="styles crop row">
      <div className="segments" role="group" aria-label="Crop shape">
        {(Object.keys(RATIOS) as Ratio[]).map((ratio) => (
          <button key={ratio} aria-pressed={crop.ratio === ratio} onClick={() => pick(ratio)}>
            {ratio}
          </button>
        ))}
      </div>
      <button className="ghost" onClick={() => onChange({ ...crop, ratio: "Free", rect: whole })}>
        Reset
      </button>
      <button className="ghost" onClick={onCancel}>
        Cancel
      </button>
      <button onClick={onDone}>Done</button>
    </div>
  );
}
