import { ReactNode } from "react";

import { FONTS } from "./boardText";
import { Axis, Box, MIN_SIZE } from "./geometry";
import { BoardItem, PictureItem, TextItem } from "./lib";
import { Icon, Menu } from "./ui";

const COLOURS = ["#2b2420", "#ffffff", "#f3e2a0", "#e9b692", "#b3202f", "#c2316f", "#e8abc4", "#5b3f8c", "#2f5f96", "#a3c6e6", "#33402c", "#a6d3ae"];
const BORDERS = { Thin: 3, Medium: 8, Thick: 20 };
const ALIGNS = { left: "Left", center: "Centre", right: "Right" } as const;
const ANIMATIONS = { fade: "Fade in", rise: "Rise", settle: "Settle" } as const;
export const SIZE = { min: 8, max: 600 };
const DEGREES = 180 / Math.PI;

export type Style = Partial<
  Box & Pick<TextItem, "font" | "size" | "align" | "colour" | "border" | "animation"> & Pick<PictureItem, "hue">
>;

export const Down = ({ children }: { children: ReactNode }) => (
  <>
    {children} <Icon name="down" />
  </>
);

/** React calls onChange on every move in a picker. The browser's own event comes once, at the end. */
const atTheEnd = (onPick: (value: string) => void) => (input: HTMLInputElement | null) => {
  if (input) input.onchange = () => onPick(input.value);
};

/** `onPreview` shows a colour while the browser's own picker is open, and `onPick` keeps it. */
export function Colours(props: {
  colours?: string[];
  value?: string;
  onPreview: (colour: string) => void;
  onPick: (colour: string) => void;
}) {
  const { colours = COLOURS, value, onPreview, onPick } = props;
  return (
    <div className="colours">
      {colours.map((colour) => (
        <button
          key={colour}
          aria-label={colour}
          aria-pressed={colour === value}
          style={{ background: colour }}
          onClick={() => onPick(colour)}
        />
      ))}
      <label className="other">
        Other
        <input
          type="color"
          value={(value ?? colours[0]).slice(0, 7)} // tape is see-through, and the picker knows only solid colours
          onChange={(event) => onPreview(event.target.value)}
          ref={atTheEnd(onPick)}
        />
      </label>
    </div>
  );
}

/** Shows each valid number at once, and keeps it on Enter or when the field loses focus. */
function NumberField(props: {
  name: string;
  /** The saved value, which stays the same while a new number is typed. */
  saved: number;
  min: number;
  max: number;
  onPreview: (value: number) => void;
  onKeep: () => void;
}) {
  const { name, min, max } = props;
  const saved = Math.round(props.saved);
  return (
    <input
      key={saved}
      className="number"
      type="number"
      aria-label={name}
      min={min}
      max={max}
      defaultValue={saved}
      onChange={(event) => {
        const value = event.target.valueAsNumber;
        if (value >= min && value <= max) props.onPreview(value);
      }}
      onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
      onBlur={props.onKeep}
    />
  );
}

type Align = (axis: Axis, side: -1 | 0 | 1) => void;

const LINES = [
  ["line-left", "Align left", "x", -1],
  ["line-across", "Align centre", "x", 0],
  ["line-right", "Align right", "x", 1],
  ["line-top", "Align top", "y", -1],
  ["line-down", "Align middle", "y", 0],
  ["line-bottom", "Align bottom", "y", 1],
] as const;

const AlignButtons = ({ onAlign }: { onAlign: Align }) => (
  <div className="aligns">
    {LINES.map(([icon, name, axis, side]) => (
      <button key={icon} aria-label={name} title={name} onClick={() => onAlign(axis, side)}>
        <Icon name={icon} />
      </button>
    ))}
  </div>
);

/** For a group, or for several selected items. */
export function SelectionStyles(props: {
  /** How many items and groups are selected. */
  count: number;
  hasGroup: boolean;
  onAlign: Align;
  onSpace: (axis: Axis) => void;
  onGroup: () => void;
  onUngroup: () => void;
}) {
  const { count, hasGroup, onAlign, onSpace, onGroup, onUngroup } = props;
  return (
    <div className="styles row">
      <span className="dim">{count === 1 ? "Group" : `${count} selected`}</span>
      <Menu className="chip right-edge" name="Align" label={<Down>Align</Down>}>
        <AlignButtons onAlign={onAlign} />
        {count > 2 && (
          <>
            <hr />
            <button onClick={() => onSpace("x")}>Equal gaps across</button>
            <button onClick={() => onSpace("y")}>Equal gaps down</button>
          </>
        )}
      </Menu>
      {count > 1 && (
        <button className="quiet" onClick={onGroup}>
          Group
        </button>
      )}
      {hasGroup && (
        <button className="quiet" onClick={onUngroup}>
          Ungroup
        </button>
      )}
    </div>
  );
}

/** The look of the selected item. Each kind of item shows only what it can use. */
export function ItemStyles(props: {
  item: BoardItem;
  /** The same item without the change in progress. */
  saved: BoardItem;
  onPreview: (style: Style) => void;
  onChange: (style: Style) => void;
  /** Keeps what the last preview showed. */
  onKeep: () => void;
  /** Lines the item up with the board. */
  onAlign: Align;
  onCrop: () => void;
}) {
  const { item, saved, onPreview, onChange, onKeep } = props;
  const border = item.border;
  const isArt = item.kind === "picture" && !!item.art;
  const keepsShape = item.kind === "picture" && !!(item.art || item.picture); // only a crop changes the shape of a picture
  const field = { onKeep, min: -2000, max: 4000 };
  const size = { onKeep, min: MIN_SIZE, max: 4000 };
  return (
    <div className="styles row" key={item.id}>
      {keepsShape && (
        <button className="quiet" onClick={props.onCrop}>
          Crop
        </button>
      )}
      {item.kind === "text" && (
        <>
          <Menu className="chip fonts" name={`Font: ${item.font}`} label={<Down>{item.font}</Down>}>
            {Object.entries(FONTS).map(([mood, fonts]) => (
              <div key={mood}>
                <p className="dim">{mood}</p>
                {fonts.map((font) => (
                  <button key={font} aria-pressed={font === item.font} style={{ fontFamily: `"${font}"` }} onClick={() => onChange({ font })}>
                    {font}
                  </button>
                ))}
              </div>
            ))}
          </Menu>
          <NumberField name="Text size" saved={(saved as TextItem).size} {...SIZE} onPreview={(size) => onPreview({ size })} onKeep={onKeep} />
          <div className="segments" role="group" aria-label="Alignment">
            {(Object.keys(ALIGNS) as (keyof typeof ALIGNS)[]).map((align) => (
              <button key={align} aria-label={ALIGNS[align]} aria-pressed={item.align === align} onClick={() => onChange({ align })}>
                <Icon name={`align-${align}`} />
              </button>
            ))}
          </div>
        </>
      )}
      {item.kind !== "picture" && (
        <Menu className="chip right-edge" name="Colour" label={<Down><span className="swatch" style={{ background: item.colour }} /></Down>}>
          <Colours value={item.colour} onPreview={(colour) => onPreview({ colour })} onPick={(colour) => onChange({ colour })} />
        </Menu>
      )}
      {isArt && item.art!.endsWith(".svg") && (
        <label className="hue">
          Colour
          <input
            type="range"
            min={0}
            max={359}
            value={item.hue ?? 0}
            onChange={(event) => onPreview({ hue: event.target.valueAsNumber })}
            ref={atTheEnd((hue) => onChange({ hue: Number(hue) }))}
          />
        </label>
      )}
      {item.kind !== "shape" && !isArt && (
        <Menu className="chip right-edge" name="Border" label={<Down>Border</Down>}>
          <button aria-pressed={!border} onClick={() => onChange({ border: undefined })}>
            No border
          </button>
          {Object.entries(BORDERS).map(([name, width]) => (
            <button
              key={name}
              aria-pressed={border?.width === width}
              onClick={() => onChange({ border: { width, colour: border?.colour ?? COLOURS[item.kind === "text" ? 0 : 1] } })}
            >
              {name}
            </button>
          ))}
          <hr />
          <Colours
            value={border?.colour}
            onPreview={(colour) => onPreview({ border: { width: border?.width ?? BORDERS.Medium, colour } })}
            onPick={(colour) => onChange({ border: { width: border?.width ?? BORDERS.Medium, colour } })}
          />
        </Menu>
      )}
      <Menu className="chip right-edge" name="Animation" label={<Down>Animation</Down>}>
        <button aria-pressed={!item.animation} onClick={() => onChange({ animation: undefined })}>
          No animation
        </button>
        {(Object.keys(ANIMATIONS) as (keyof typeof ANIMATIONS)[]).map((animation) => (
          <button key={animation} aria-pressed={item.animation === animation} onClick={() => onChange({ animation })}>
            {ANIMATIONS[animation]}
          </button>
        ))}
      </Menu>
      <Menu className="chip right-edge position" name="Position" label={<Down>Position</Down>}>
        <AlignButtons onAlign={props.onAlign} />
        <label>
          From left
          <NumberField name="From left" saved={saved.x - saved.w / 2} {...field} onPreview={(left) => onPreview({ x: left + item.w / 2 })} />
        </label>
        <label>
          From top
          <NumberField name="From top" saved={saved.y - saved.h / 2} {...field} onPreview={(top) => onPreview({ y: top + item.h / 2 })} />
        </label>
        <label>
          Width
          <NumberField name="Width" saved={saved.w} {...size} onPreview={(w) => onPreview({ w, x: saved.x + (w - saved.w) / 2, ...(keepsShape && { h: (saved.h * w) / saved.w, y: saved.y + ((saved.h * w) / saved.w - saved.h) / 2 }) })} />
        </label>
        {item.kind !== "text" && !keepsShape && (
          <label>
            Height
            <NumberField name="Height" saved={saved.h} {...size} onPreview={(h) => onPreview({ h, y: saved.y + (h - saved.h) / 2 })} />
          </label>
        )}
        <label>
          Angle
          <NumberField name="Angle" saved={saved.angle * DEGREES} min={-180} max={180} onKeep={onKeep} onPreview={(angle) => onPreview({ angle: angle / DEGREES })} />
        </label>
      </Menu>
    </div>
  );
}
