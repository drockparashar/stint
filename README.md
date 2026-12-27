# Stint

A focus timer that asks what you plan to do and what happened, with a habit tracker beside it.

Name a block of time, run it, and write a short note when it ends. Every block is saved to its day. The colour on the screen is the time you have left.

## Features

**Timer**

- Type a name and press Enter to start. The app remembers your last length and tag.
- Pause, add 5 minutes, or finish early.
- Full screen that keeps the display on, and a small window that stays above other apps (in browsers that support it).
- A chime and a notification at the end.
- The end time is stored in the database, so a reload does not lose the timer, and your devices stay in sync.

**Habits**

- One row per habit. Days in a row join into one bar.
- A skipped day does not break a streak.
- Give a habit a length to start it as a block. Finishing the block as "Done" marks the day.

**Days and months**

- Each day shows its plans beside its results.
- The month shows the hours and the habits of every day.
- Copy a day as Markdown.

**Accounts**

- Sign in with a username and a passcode. Each account sees only its own data.
- Light and dark mode.

| Key | Action |
| --- | --- |
| `N` | New block |
| `Space` | Pause or resume |
| `E` | Finish |
| `F` | Full screen |

## Built with

[React](https://react.dev), [Vite](https://vite.dev), [Convex](https://convex.dev) for the database and the server functions, and [Convex Auth](https://docs.convex.dev/auth/convex-auth). The styles are plain CSS.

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
| `convex/users.ts` | Sign-up switch and user checks |
| `src/Stage.tsx` | The timer screens |
| `src/Habits.tsx` | The habits page and the daily checklist |
| `src/streaks.ts` | Streak rules |
| `src/styles.css` | Colours and all styles |

To change the colour of a tag, edit its `--hue` in `src/styles.css`.
