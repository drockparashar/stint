# Stint

**Plan one block of time, do it, and write down what happened.** Stint is a focus timer with a habit tracker and vision boards, in one quiet web app.

[What it does](#what-it-does) · [Shortcuts](#shortcuts) · [How it works](#how-it-works) · [Run it locally](#run-it-locally) · [Put it online](#put-it-online)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/today-dark.webp">
  <img src="docs/today-light.webp" alt="The Today page: the block form beside a vision board, with habits and the finished blocks of the day below" width="100%">
</picture>

## What it does

### The colour on the screen is the time you have left

Type a name and press Enter. The colour drains as the time passes, so you can read the timer from across the room.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/timer-dark.webp">
  <img src="docs/timer-light.webp" alt="A running block with 32 minutes left. The colour fills about two thirds of the screen" width="100%">
</picture>

- Pause, add 5 minutes, or finish early.
- Use full screen, or a small window that stays above other apps in browsers that support it.
- When the time is up, write a short note. Your plan stays beside the result.
- Close the tab if you want. The end time is in the database, so every device shows the same timer.

### Habits fill in as you work

Days in a row join into one bar. A skipped day does not break a streak. Give a habit a length, and finishing its block as "Done" marks the day.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/habits-dark.webp">
  <img src="docs/habits-light.webp" alt="The habits page: one row for each habit, where days in a row join into one bar" width="100%">
</picture>

### A month you can read at a glance

Each square is a day, and a full square is 8 hours. The strip below it shows the habits of that day.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/month-dark.webp">
  <img src="docs/month-light.webp" alt="The month page: hours by tag for each day, with the habits below" width="100%">
</picture>

### Vision boards, with a real editor

Start from one of eight looks or from a blank board. Your board then stands beside the form on the Today page.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/board-dark.webp">
  <img src="docs/board-light.webp" alt="The board editor with a scrapbook board and the art shelf" width="100%">
</picture>

- **Pictures:** drop, paste or pick them. Resize, rotate and crop them. A crop only hides a part, so you can change it later.
- **Text:** 24 fonts in six moods, with colours, borders and short animations.
- **Art shelf:** 32 doodles, 12 vintage pieces and 12 shapes. You can mix pieces from different looks.
- **Groups and layers:** select several items, then group, align or space them evenly.
- **Share:** send a link. Other people can add the board to their own, and they always see your newest version.
- **Download:** save a board as a 3200 by 2000 picture.

Helper lines show what an item lines up with, and when two gaps are equal:

<img src="docs/helper-lines.gif" alt="A picture is dragged on a board. Pink lines appear when it lines up with the others, and both gaps read 40" width="100%">

## Shortcuts

| Timer | |
| --- | --- |
| `N` | New block |
| `Space` | Pause or resume |
| `E` | Finish |
| `F` | Full screen |

| Boards | |
| --- | --- |
| `Cmd` `Z`, `Cmd` `Shift` `Z` | Undo, redo |
| `Cmd` `D` | Duplicate |
| `Cmd` `A` | Select all |
| `Cmd` `G`, `Cmd` `Shift` `G` | Group, ungroup |
| `[` and `]` | Move one layer back or forward |
| Arrow keys | Move by 1, or by 10 with `Shift` |
| `Shift` while you drag | Move in a straight line |
| `Cmd` while you drag | Turn snapping off |

On Windows and Linux, use `Ctrl` in place of `Cmd`.

## How it works

```mermaid
flowchart LR
  A[React app] -- "mutation" --> B[Convex functions]
  B --> C[(Convex database)]
  B --> D[(File storage)]
  C -- "live query" --> A
  C -- "live query" --> E[Your other devices]
  D -- "photos" --> A
```

- **Small:** four runtime packages: React, React DOM, Convex and Convex Auth. The styles are plain CSS. The board editor uses no canvas or drag library.
- **Live:** every page reads live queries, so a change on one device shows on the others.
- **No countdown in the database:** a running block stores its end time. Each device calculates the time left.
- **One save for one action:** a drag stays on the screen, and its result saves once when you let go. Undo takes back one action at a time.
- **Light photos:** the browser shrinks a photo before it uploads it.

Built with [React](https://react.dev), [Vite](https://vite.dev), [Convex](https://convex.dev) and [Convex Auth](https://docs.convex.dev/auth/convex-auth).

## Run it locally

You need Node.js 22.12 or newer.

```bash
git clone https://github.com/drockparashar/stint.git
cd stint
npm install
npm run dev
```

The first run asks you to sign in to Convex and creates a project. Then open http://localhost:5173.

New accounts are closed by default. Open them in a second terminal, then create your account:

```bash
npx convex env set SIGN_UPS_OPEN true
```

Set it to `false` when everyone has an account.

## Put it online

The front end is a static site, so any static host works. On Vercel:

1. Import the repository.
2. Set the build command to `npx convex deploy --cmd 'npm run build'` and the output folder to `dist`.
3. Add `CONVEX_DEPLOY_KEY`, a production deploy key from the Convex dashboard.
4. Open sign-ups on the live database: `npx convex env set --prod SIGN_UPS_OPEN true`.

## Where things are

| Path | What it has |
| --- | --- |
| `convex/schema.ts` | Database tables |
| `convex/blocks.ts` | Timer rules |
| `convex/habits.ts` | Habits and their days |
| `convex/boards.ts` | Boards, their pictures, and sharing |
| `convex/users.ts` | Sign-up switch and user checks |
| `src/Stage.tsx` | The timer screens |
| `src/Habits.tsx` | The habits page and the daily checklist |
| `src/streaks.ts` | Streak rules |
| `src/Board.tsx` | The board editor |
| `src/geometry.ts` | Resize, rotate, helper lines and align |
| `src/crop.ts` | Crop rules |
| `src/looks.ts` | The ready-made boards, as data |
| `src/library.ts` | The list of art and shapes |
| `src/styles.css` | Colours and all styles |

To change the colour of a tag, edit its `--hue` in `src/styles.css`. To add a look, add a list of items to `src/looks.ts`.

## Credits

- Doodles: [Open Doodles](https://www.opendoodles.com) by Pablo Stanley, CC0.
- Vintage art: public domain works from [The Met](https://www.metmuseum.org/art/collection).
- Fonts: [Google Fonts](https://fonts.google.com).

The screenshots show sample data.
