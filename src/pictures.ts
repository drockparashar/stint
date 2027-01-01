import { ConvexReactClient } from "convex/react";

import { api } from "../convex/_generated/api";
import { Id } from "../convex/_generated/dataModel";

const LARGE = 1600; // the longest side in pixels. A board is 1600 units wide.
const SMALL = 480;
const KEEP_BYTES = 500_000;
const KEEP_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** An <img> and not createImageBitmap, because Safari loses the rotation of phone photos there. */
async function load(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

async function shrink(image: HTMLImageElement, longest: number, isPhoto: boolean) {
  const scale = Math.min(1, longest / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.naturalWidth * scale);
  canvas.height = Math.round(image.naturalHeight * scale);
  const context = canvas.getContext("2d")!;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const encode = (type: string) => new Promise<Blob>((done) => canvas.toBlob((blob) => done(blob!), type, 0.82));
  const blob = await encode("image/webp");
  // A browser that cannot write WebP returns a PNG, which is very large for a photo
  return blob.type !== "image/webp" && isPhoto ? encode("image/jpeg") : blob;
}

async function store(convex: ConvexReactClient, blob: Blob) {
  const url = await convex.mutation(api.boards.uploadUrl, {});
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": blob.type }, body: blob });
  if (!response.ok) throw new Error("Upload failed");
  return ((await response.json()) as { storageId: Id<"_storage"> }).storageId;
}

export type Opened = { url: string; file: File; image: HTMLImageElement };

/** Fails when the browser cannot show the file, for example an iPhone HEIC photo in Chrome. */
export async function openPicture(file: File): Promise<Opened> {
  const url = URL.createObjectURL(file);
  try {
    return { url, file, image: await load(url) };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

/** Shrinks a picture and uploads it. Returns null when the server refuses it. */
export async function uploadPicture(convex: ConvexReactClient, id: Id<"boards">, { file, image }: Opened) {
  const longest = Math.max(image.naturalWidth, image.naturalHeight);
  const isGif = file.type === "image/gif"; // a canvas would stop its motion
  const isKept = isGif || (longest <= LARGE && file.size <= KEEP_BYTES && KEEP_TYPES.includes(file.type));
  const isPhoto = file.type !== "image/png";
  const [large, small] = await Promise.all([
    isKept ? file : shrink(image, LARGE, isPhoto),
    !isGif && longest > SMALL ? shrink(image, SMALL, isPhoto) : undefined,
  ]);
  const [largeId, smallId] = await Promise.all([store(convex, large), small && store(convex, small)]);
  return await convex.mutation(api.boards.addPicture, { id, file: largeId, small: smallId });
}
