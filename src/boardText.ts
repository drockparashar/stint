import { CSSProperties } from "react";

import { rotate } from "./geometry";
import { BoardItem, TextItem } from "./lib";

/** Google Fonts by mood. The browser downloads a font only when something on the page uses it. */
export const FONTS = {
  Editorial: ["Instrument Serif", "Playfair Display", "Cormorant Garamond", "Bodoni Moda", "Gloock", "Italiana"],
  Handwritten: ["Reenie Beanie", "Homemade Apple", "Nothing You Could Do", "Covered By Your Grace", "La Belle Aurore"],
  Script: ["Pinyon Script", "Parisienne", "Monsieur La Doulaise", "Sacramento"],
  Retro: ["Caprasimo", "Chonburi", "Shrikhand"],
  Bold: ["Anton", "League Gothic", "Archivo Black", "Familjen Grotesk"],
  Typewriter: ["Special Elite", "Courier Prime"],
};

const families = Object.values(FONTS).flat();
export const FONTS_URL = `https://fonts.googleapis.com/css2?${families.map((font) => `family=${font.replaceAll(" ", "+")}`).join("&")}&display=swap`;

export const PLACEHOLDER = "Write something";
export const PAPER = "#fbf6ee";
export const SLOT = "#d9d2c8"; // an empty frame

export const borderStyle = ({ border }: BoardItem) => (border ? `${border.width}px solid ${border.colour}` : undefined);

export const textStyle = (item: TextItem): CSSProperties => ({
  fontFamily: `"${item.font}"`,
  fontSize: `${item.size}px`,
  color: item.colour,
  textAlign: item.align,
  border: borderStyle(item),
  padding: item.border ? "0.25em 0.4em" : undefined,
});

/** The text on the page, but not visible. The caller removes it. */
export function measure(item: TextItem) {
  const element = document.createElement("p");
  element.className = "words measure";
  Object.assign(element.style, textStyle(item), { width: `${item.w}px` });
  element.textContent = (item.text || PLACEHOLDER) + "\u200b"; // so that an empty last line counts
  document.body.append(element);
  return element;
}

/** Gives a text the height that its words need. The top stays where it is, or the bottom when `side` is 1. */
export function fitText(item: TextItem, side: -1 | 1 = -1): TextItem {
  const element = measure(item);
  const h = element.offsetHeight;
  element.remove();
  const shift = rotate({ x: 0, y: (-side * (h - item.h)) / 2 }, item.angle);
  return { ...item, h, x: item.x + shift.x, y: item.y + shift.y };
}
