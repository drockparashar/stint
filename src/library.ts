/**
 * The art shelf. Every file is free to give out again inside the app:
 * doodles are Open Doodles by Pablo Stanley (CC0), and vintage art is public domain from The Met (CC0).
 */

export const DOODLES =
  "running reading dancing coffee meditating plant ballet laying roller-skating swinging petting groovy unboxing loving doggie sitting-reading reading-side strolling levitate float chilling dog-jump selfie ice-cream jumping sitting sleek rolling moshing clumsy bikini zombieing"
    .split(" ")
    .map((name) => `${name}.svg`);

export const VINTAGE =
  "rose lily fritillaria butterfly butterfly-up moon bouquet still-life harvest-moon oriole shell butterfly-hunt"
    .split(" ")
    .map((name) => `${name}.webp`);

export const artUrl = (file: string) => `/library/${file}`;

/** Outlines in a 100 by 100 box, which stretches to the size of the item. */
export const SHAPES: Record<string, { name: string; path: string; w: number; h: number; colour?: string }> = {
  square: { name: "Square", path: "M0 0H100V100H0Z", w: 240, h: 240 },
  circle: { name: "Circle", path: "M50 0A50 50 0 0 1 50 100A50 50 0 0 1 50 0Z", w: 240, h: 240 },
  arch: { name: "Arch", path: "M0 100V50A50 50 0 0 1 100 50V100Z", w: 220, h: 300 },
  triangle: { name: "Triangle", path: "M50 0 100 100H0Z", w: 240, h: 210 },
  star: { name: "Star", path: "M50 0 62.3 33 97.6 34.5 70 56.5 79.4 90.5 50 71 20.6 90.5 30 56.5 2.4 34.5 37.7 33Z", w: 220, h: 220 },
  sparkle: { name: "Sparkle", path: "M50 0C54 34 66 46 100 50 66 54 54 66 50 100 46 66 34 54 0 50 34 46 46 34 50 0Z", w: 200, h: 200 },
  burst: {
    name: "Burst",
    path: "M50 0 58.5 13 71.7 5 73.7 20.3 89.1 18.8 84.2 33.5 98.7 38.9 88 50 98.7 61.1 84.2 66.5 89.1 81.2 73.7 79.7 71.7 95 58.5 87 50 100 41.5 87 28.3 95 26.3 79.7 10.9 81.2 15.8 66.5 1.3 61.1 12 50 1.3 38.9 15.8 33.5 10.9 18.8 26.3 20.3 28.3 5 41.5 13Z",
    w: 240,
    h: 240,
  },
  heart: { name: "Heart", path: "M50 95C20 70 0 52 0 28 0 10 13 2 26 2 37 2 46 8 50 18 54 8 63 2 74 2 87 2 100 10 100 28 100 52 80 70 50 95Z", w: 220, h: 200 },
  flower: {
    name: "Flower",
    path: "M58 50a21 21 0 1 0 42 0a21 21 0 1 0-42 0ZM43.5 75.1a21 21 0 1 0 42 0a21 21 0 1 0-42 0ZM14.5 75.1a21 21 0 1 0 42 0a21 21 0 1 0-42 0ZM0 50a21 21 0 1 0 42 0a21 21 0 1 0-42 0ZM14.5 24.9a21 21 0 1 0 42 0a21 21 0 1 0-42 0ZM43.5 24.9a21 21 0 1 0 42 0a21 21 0 1 0-42 0ZM30 50a20 20 0 1 0 40 0a20 20 0 1 0-40 0Z",
    w: 240,
    h: 240,
  },
  tape: {
    name: "Tape",
    path: "M3 0H97L100 12 97 25 100 37 97 50 100 62 97 75 100 87 97 100H3L0 87 3 75 0 62 3 50 0 37 3 25 0 12Z",
    w: 190,
    h: 46,
    colour: "#f3e2a0cc",
  },
  arrow: { name: "Arrow", path: "M0 36H64V8L100 50 64 92V64H0Z", w: 260, h: 130 },
  bubble: { name: "Speech bubble", path: "M10 0H90Q100 0 100 10V65Q100 75 90 75H45L22 100V75H10Q0 75 0 65V10Q0 0 10 0Z", w: 320, h: 230 },
};
