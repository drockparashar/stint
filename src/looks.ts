import { fitText } from "./boardText";
import { copyWithNewIds } from "./groups";
import { BoardItem, TextItem } from "./lib";

/** The ready-made boards. Each is only a list of items, so a new look needs no new code. */

export type Look = { name: string; note: string; paper: string; items: BoardItem[] };

const box = (x: number, y: number, w: number, h: number, degrees = 0) => ({ id: "", x, y, w, h, angle: (degrees * Math.PI) / 180 });
const MIDDLE = { x: 0.5, y: 0.5 };

const frame = (...place: Parameters<typeof box>): BoardItem => ({ ...box(...place), kind: "picture", focus: MIDDLE });
const art = (file: string, place: Parameters<typeof box>, hue?: number): BoardItem => ({
  ...box(...place),
  kind: "picture",
  focus: MIDDLE,
  art: file,
  hue,
});
const shape = (name: string, colour: string, ...place: Parameters<typeof box>): BoardItem => ({ ...box(...place), kind: "shape", shape: name, colour });
/** `top` is the upper edge, because the font decides the height. */
const text = (
  words: string,
  [font, size, colour]: [string, number, string],
  [x, top, w, degrees]: [number, number, number, number?],
  align: TextItem["align"] = "left",
): BoardItem => ({ ...box(x, top, w, 0, degrees), kind: "text", text: words, font, size, colour, align });

const together = (group: string, ...items: BoardItem[]) => items.map((item) => ({ ...item, group }));

const LOOK_LIST: Look[] = [
  { name: "Blank", note: "Start from nothing", paper: "#fbf6ee", items: [] },
  {
    name: "Herbarium",
    note: "Slow growth, calm and green",
    paper: "#f3eee0",
    items: [
      frame(330, 560, 400, 560),
      art("still-life.webp", [640, 770, 300, 300]),
      art("rose.webp", [1240, 500, 640, 869, 4]),
      art("lily.webp", [830, 420, 420, 616, -6]),
      text("Grow slowly", ["Cormorant Garamond", 176, "#33402c"], [560, 84, 900]),
      text("small roots, every day", ["Pinyon Script", 64, "#8a4358"], [1130, 900, 620]),
      text("1.  Water the morning\n2.  Read ten pages\n3.  Say no once a week", ["Courier Prime", 27, "#33402c"], [330, 866, 400]),
    ],
  },
  {
    name: "Magazine",
    note: "Your year as a cover story",
    paper: "#ffffff",
    items: [
      art("bouquet.webp", [490, 500, 980, 1000]),
      text("2027", ["League Gothic", 520, "#c4142f"], [1010, -55, 1180]),
      text("The year I make room for what I love", ["Instrument Serif", 84, "#1c1a19"], [1290, 515, 520]),
      text("Inside: one class, two trips,\nand dinner at home on Fridays", ["Familjen Grotesk", 30, "#1c1a19"], [1290, 830, 520]),
    ],
  },
  {
    name: "Clean grid",
    note: "Equal tiles and quiet type",
    paper: "#f4f1ec",
    items: [
      frame(215, 265, 350, 430),
      art("butterfly-hunt.webp", [605, 265, 350, 430]),
      text("less,\nbut better", ["Italiana", 80, "#3b342f"], [995, 160, 350], "center"),
      art("still-life.webp", [1385, 265, 350, 430]),
      art("shell.webp", [215, 735, 350, 430]),
      frame(605, 735, 350, 430),
      frame(995, 735, 350, 430),
      art("moon.webp", [1385, 735, 330, 330]),
    ],
  },
  {
    name: "Scrapbook",
    note: "Tilted prints, tape and handwriting",
    paper: "#d9b8a6",
    items: [
      ...together(
        "left print",
        shape("square", "#fffdf8", 400, 430, 520, 600, -5),
        frame(394, 392, 450, 450, -5),
        text("somewhere by the sea", ["Homemade Apple", 34, "#3a2c25"], [420, 650, 420, -5], "center"),
        shape("tape", "#f3e2a0cc", 375, 130, 190, 46, -9),
      ),
      ...together(
        "middle print",
        shape("square", "#fffdf8", 900, 360, 470, 540, 4),
        art("harvest-moon.webp", [903, 326, 400, 400, 4]),
        text("more evenings out", ["Homemade Apple", 30, "#3a2c25"], [888, 546, 420, 4], "center"),
        shape("tape", "#b9d0c0cc", 925, 92, 190, 46, 7),
      ),
      ...together(
        "right print",
        shape("square", "#fffdf8", 1360, 720, 400, 470, -3),
        frame(1357, 690, 340, 350, -3),
        text("us, laughing", ["Homemade Apple", 32, "#3a2c25"], [1368, 878, 320, -3], "center"),
        shape("tape", "#f3e2a0cc", 1352, 490, 170, 44, -6),
      ),
      art("butterfly.webp", [985, 810, 300, 304, 12]),
      text("good things take time", ["Covered By Your Grace", 90, "#5a1f2e"], [470, 832, 820]),
    ],
  },
  {
    name: "Doodles",
    note: "Bold, playful, a little loud",
    paper: "#c8b6f0",
    items: [
      shape("square", "#ffd9e4", 1180, 500, 840, 1000),
      art("running.svg", [1160, 300, 640, 480]),
      art("doggie.svg", [1330, 770, 420, 315]),
      art("roller-skating.svg", [260, 770, 420, 315, -4], 260),
      text("Say yes\nmore\noften", ["Caprasimo", 160, "#1d1433"], [420, 56, 720]),
      text("one new thing\na month", ["Shrikhand", 48, "#1d1433"], [960, 700, 380, -4]),
    ],
  },
  {
    name: "Moonlight",
    note: "Rest, sleep and quiet nights",
    paper: "#2b1a33",
    items: [
      art("moon.webp", [1130, 470, 820, 820]),
      art("butterfly-up.webp", [580, 790, 280, 277, -18]),
      text("Rest is\nalso work", ["Italiana", 160, "#f6e7ee"], [440, 110, 720]),
      text("lights out by ten", ["Sacramento", 84, "#eaa9c4"], [400, 510, 620]),
      frame(250, 790, 260, 260),
    ],
  },
  {
    name: "One big goal",
    note: "The goal, the first step, and what gets in the way",
    paper: "#ffe3dc",
    items: [
      shape("square", "#f2b9ad", 470, 500, 940, 1000),
      art("running.svg", [500, 560, 747, 560], 20),
      text("RUN\n42 KM", ["Anton", 265, "#b3202f"], [1210, 10, 720]),
      text("First step", ["Archivo Black", 34, "#3c1418"], [1210, 660, 620]),
      text("Three short runs a week.", ["Familjen Grotesk", 34, "#3c1418"], [1210, 706, 620]),
      text("In the way", ["Archivo Black", 34, "#3c1418"], [1210, 800, 620]),
      text("Late evenings. So I run at seven.", ["Familjen Grotesk", 34, "#3c1418"], [1210, 846, 620]),
    ],
  },
  {
    name: "Four areas",
    note: "Work, Learn, Body and Life in one view",
    paper: "#ffffff",
    items: [
      shape("square", "#e9b692", 400, 250, 800, 500),
      shape("square", "#a3c6e6", 1200, 250, 800, 500),
      shape("square", "#a6d3ae", 400, 750, 800, 500),
      shape("square", "#e8abc4", 1200, 750, 800, 500),
      art("unboxing.svg", [560, 290, 440, 330], 40),
      art("sitting-reading.svg", [1370, 280, 430, 323], 220),
      art("ballet.svg", [540, 770, 460, 345], 130),
      art("petting.svg", [1390, 760, 390, 293]),
      text("Work", ["Gloock", 92, "#2b2420"], [230, 28, 380]),
      text("Learn", ["Gloock", 92, "#2b2420"], [1030, 28, 380]),
      text("Body", ["Gloock", 92, "#2b2420"], [230, 528, 380]),
      text("Life", ["Gloock", 92, "#2b2420"], [1030, 528, 380]),
      text("Ship one\nthing I love", ["Nothing You Could Do", 34, "#2b2420"], [230, 380, 380]),
      text("Ten books,\none language", ["Nothing You Could Do", 34, "#2b2420"], [1030, 380, 380]),
      text("Strong, not\nperfect", ["Nothing You Could Do", 34, "#2b2420"], [230, 880, 380]),
      text("Call home\non Sundays", ["Nothing You Could Do", 34, "#2b2420"], [1030, 880, 380]),
    ],
  },
];

export const LOOKS = LOOK_LIST.map((look) => ({ ...look, items: look.items.map((item, i) => ({ ...item, id: String(i) })) }));

/** Copies the items to a board, and gives the texts their height. */
export async function copyItems(items: BoardItem[]) {
  const fonts = items.flatMap((item) => (item.kind === "text" ? `40px "${item.font}"` : []));
  await Promise.all(fonts.map((font) => document.fonts.load(font).catch(() => {})));
  return copyWithNewIds(items.map((item) => (item.kind === "text" ? fitText(item) : item)));
}
