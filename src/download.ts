import { PAPER, SLOT, measure } from "./boardText";
import { BOARD } from "./geometry";
import { Board, BoardItem, PictureItem, TextItem } from "./lib";
import { SHAPES, artUrl } from "./library";

const SCALE = 2; // 3200 by 2000 pixels

/** Through fetch, because the browser does not give back a canvas with a picture from another site. */
async function loadPicture(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`No picture at ${url}`);
  const local = URL.createObjectURL(await response.blob());
  const image = new Image();
  image.src = local;
  await image.decode();
  URL.revokeObjectURL(local);
  return image;
}

/** The same as the CSS hue-rotate filter. Safari has no filters on a canvas. */
function turnHue(context: CanvasRenderingContext2D, degrees: number) {
  const cos = Math.cos((degrees * Math.PI) / 180);
  const sin = Math.sin((degrees * Math.PI) / 180);
  const rows = [
    [0.213 + 0.787 * cos - 0.213 * sin, 0.715 - 0.715 * cos - 0.715 * sin, 0.072 - 0.072 * cos + 0.928 * sin],
    [0.213 - 0.213 * cos + 0.143 * sin, 0.715 + 0.285 * cos + 0.14 * sin, 0.072 - 0.072 * cos - 0.283 * sin],
    [0.213 - 0.213 * cos - 0.787 * sin, 0.715 - 0.715 * cos + 0.715 * sin, 0.072 + 0.928 * cos + 0.072 * sin],
  ];
  const pixels = context.getImageData(0, 0, context.canvas.width, context.canvas.height);
  const { data } = pixels;
  for (let i = 0; i < data.length; i += 4) {
    const [red, green, blue] = [data[i], data[i + 1], data[i + 2]];
    rows.forEach((row, channel) => (data[i + channel] = row[0] * red + row[1] * green + row[2] * blue));
  }
  context.putImageData(pixels, 0, 0);
}

/** Draws the part that the crop keeps, like the picture on the board. */
function drawPicture(context: CanvasRenderingContext2D, item: PictureItem, image: HTMLImageElement) {
  const edge = item.border?.width ?? 0;
  const [w, h] = [item.w - 2 * edge, item.h - 2 * edge];
  const cover = Math.max(w / image.naturalWidth, h / image.naturalHeight) * (item.zoom ?? 1);
  const [fromW, fromH] = [w / cover, h / cover];
  const from = [(image.naturalWidth - fromW) * item.focus.x, (image.naturalHeight - fromH) * item.focus.y, fromW, fromH] as const;
  if (!item.hue) return context.drawImage(image, ...from, edge, edge, w, h);
  const turned = document.createElement("canvas");
  turned.width = Math.ceil(w * SCALE);
  turned.height = Math.ceil(h * SCALE);
  const turnedContext = turned.getContext("2d")!;
  turnedContext.drawImage(image, ...from, 0, 0, turned.width, turned.height);
  turnHue(turnedContext, item.hue);
  context.drawImage(turned, edge, edge, w, h);
}

/** Reads the lines from real text on the page, so that they break at the same words. */
function linesOf(item: TextItem) {
  const element = measure(item);
  const { left, top } = element.getBoundingClientRect();
  const lines: { text: string; x: number; y: number }[] = [];
  const range = document.createRange();
  let start = 0;
  for (const character of item.text) {
    range.setStart(element.firstChild!, start);
    range.setEnd(element.firstChild!, (start += character.length));
    const rect = range.getBoundingClientRect();
    if (character === "\n") continue;
    const line = lines.at(-1);
    if (line && Math.abs(line.y - (rect.top - top)) < item.size / 2) line.text += character;
    else lines.push({ text: character, x: rect.left - left, y: rect.top - top });
  }
  element.remove();
  return lines;
}

function drawText(context: CanvasRenderingContext2D, item: TextItem) {
  context.font = `400 ${item.size}px "${item.font}"`;
  context.fillStyle = item.colour;
  for (const { text, x, y } of linesOf(item)) context.fillText(text, x, y + context.measureText(text).fontBoundingBoxAscent);
}

async function drawItem(context: CanvasRenderingContext2D, item: BoardItem, pictures: Board["pictures"]) {
  // Everything slow comes first, because the context keeps one place for one item at a time
  const url = item.kind === "picture" ? (item.art ? artUrl(item.art) : item.picture && pictures[item.picture]?.url) : undefined;
  const image = url ? await loadPicture(url) : undefined;
  if (item.kind === "text") await document.fonts.load(`40px "${item.font}"`);

  context.save();
  context.translate(item.x, item.y);
  context.rotate(item.angle);
  context.translate(-item.w / 2, -item.h / 2);
  if (item.kind === "text") drawText(context, item);
  else if (item.kind === "picture" && image) drawPicture(context, item, image);
  else if (item.kind === "picture") {
    context.fillStyle = SLOT;
    context.fillRect(0, 0, item.w, item.h);
  } else {
    context.save();
    context.scale(item.w / 100, item.h / 100);
    context.fillStyle = item.colour;
    context.fill(new Path2D(SHAPES[item.shape]?.path));
    context.restore();
  }
  if (item.border) {
    const { width, colour } = item.border;
    context.strokeStyle = colour;
    context.lineWidth = width;
    context.strokeRect(width / 2, width / 2, item.w - width, item.h - width);
  }
  context.restore();
}

/** Saves the board as a picture. An empty frame keeps its colour, without the words "Your photo". */
export async function downloadBoard({ name, paper, items, pictures }: Pick<Board, "name" | "paper" | "items" | "pictures">) {
  const canvas = document.createElement("canvas");
  canvas.width = BOARD.w * SCALE;
  canvas.height = BOARD.h * SCALE;
  const context = canvas.getContext("2d")!;
  context.imageSmoothingQuality = "high";
  context.scale(SCALE, SCALE);
  context.fillStyle = paper ?? PAPER;
  context.fillRect(0, 0, BOARD.w, BOARD.h);
  for (const item of items) await drawItem(context, item, pictures);

  const blob = await new Promise<Blob>((done, fail) => canvas.toBlob((png) => (png ? done(png) : fail(new Error("No picture"))), "image/png"));
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${name.replace(/[\\/:*?"<>|]/g, "-")}.png`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000); // the browser can still be reading it
}
