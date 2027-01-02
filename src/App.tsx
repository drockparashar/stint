import { useAuthActions } from "@convex-dev/auth/react";
import { useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { api } from "../convex/_generated/api";
import { BoardPage } from "./Board";
import { BoardsPage, TodayBoard } from "./Boards";
import { Day } from "./Day";
import { HabitChecklist, HabitsPage, useIsWide } from "./Habits";
import { Month } from "./Month";
import { Queue } from "./Queue";
import { SharedBoard } from "./SharedBoard";
import { MiniTimer, Stage } from "./Stage";
import { BlockActions, ToastProvider, useBlockActions } from "./actions";
import { announceEnd } from "./alerts";
import { PlanValues } from "./forms";
import { firstBlock, forgetFirstBlock } from "./firstBlock";
import { Block, clockText, remainingMs, useHash, useNow, useToday } from "./lib";
import { sharedKey, takeShared } from "./sharing";
import { ThemeButton } from "./theme";
import { Icon, Menu } from "./ui";

function useRoute() {
  const hash = useHash();
  return {
    board: hash.match(/^#\/board\/(\w+)$/)?.[1],
    day: hash.match(/^#\/day\/(\d{4}-\d{2}-\d{2})$/)?.[1],
    isBoards: hash === "#/boards",
    isHabits: hash === "#/habits",
    shared: sharedKey(hash),
    month: hash.match(/^#\/month\/(\d{4}-\d{2})$/)?.[1],
  };
}

/** One long timer, not a repeating one: browsers slow repeating timers in hidden tabs. */
function useBlockEnd(active: Block | null | undefined, finish: BlockActions["finish"]) {
  const id = active?._id;
  const endsAt = active?.status === "running" ? active.endsAt : undefined;
  useEffect(() => {
    if (!id || !endsAt) return;
    const delay = endsAt - Date.now();
    const timer = setTimeout(
      () => {
        if (delay > 0) announceEnd(active!.title);
        void finish({ id });
      },
      Math.max(0, delay),
    );
    return () => clearTimeout(timer);
  }, [id, endsAt]);
}

function useFloatingWindow() {
  const [win, setWin] = useState<Window | null>(null);
  const open = async () => {
    const floating = await window.documentPictureInPicture.requestWindow({ width: 300, height: 190 });
    document.querySelectorAll<HTMLElement>("style, link[rel=stylesheet]").forEach((node) => {
      const copy = floating.document.importNode(node, true);
      if (node instanceof HTMLLinkElement) copy.setAttribute("href", node.href);
      floating.document.head.append(copy);
    });
    floating.addEventListener("pagehide", () => setWin(null));
    setWin(floating);
  };
  return [win, "documentPictureInPicture" in window ? open : undefined] as const;
}

/** Whole minutes, because a hidden tab can update as rarely as once a minute. */
function TabTitle({ block }: { block: Block | null }) {
  const now = useNow();
  let title = "Stint";
  if (block?.status === "running") title = `${Math.ceil(remainingMs(block, now) / 60_000)} min left: ${block.title}`;
  if (block?.status === "paused") title = `Paused: ${block.title}`;
  if (block?.status === "review") title = `Time is up: ${block.title}`;
  useEffect(() => {
    document.title = title;
  }, [title]);
  return null;
}

function HeaderClock({ block }: { block: Block }) {
  const now = useNow();
  return (
    <a href="#/" className="now" data-tag={block.tag}>
      {block.status === "review" ? (
        "Write what happened"
      ) : (
        <>
          {clockText(remainingMs(block, now))} <span>{block.title}</span>
        </>
      )}
    </a>
  );
}

/** True after 4 seconds without input. The header and the controls fade then, so only the time or the board is left. */
function useIdle(isOn: boolean) {
  const [isIdle, setIsIdle] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const wake = () => {
      setIsIdle(false);
      clearTimeout(timer);
      if (isOn) timer = setTimeout(() => setIsIdle(true), 4000);
    };
    wake();
    const events = ["pointermove", "pointerdown", "keydown", "scroll"];
    for (const type of events) addEventListener(type, wake);
    return () => {
      clearTimeout(timer);
      for (const type of events) removeEventListener(type, wake);
    };
  }, [isOn]);
  return isIdle;
}

function UserMenu() {
  const username = useQuery(api.users.me);
  const { signOut } = useAuthActions();
  return (
    <Menu
      className="right user"
      name={`Account: ${username ?? ""}`}
      label={
        <>
          <span>{username}</span> <Icon name="down" />
        </>
      }
    >
      <ThemeButton />
      <dl className="shortcuts">
        <dt>New block</dt>
        <dd>
          <kbd>N</kbd>
        </dd>
        <dt>Pause or resume</dt>
        <dd>
          <kbd>Space</kbd>
        </dd>
        <dt>Finish</dt>
        <dd>
          <kbd>E</kbd>
        </dd>
        <dt>Full screen</dt>
        <dd>
          <kbd>F</kbd>
        </dd>
      </dl>
      <hr />
      <button
        onClick={() => {
          location.hash = "#/";
          void signOut();
        }}
      >
        Sign out
      </button>
    </Menu>
  );
}

function Pages() {
  const current = useQuery(api.blocks.current);
  const habits = useQuery(api.habits.list);
  const todayBoard = useQuery(api.boards.today);
  const isWide = useIsWide();
  const actions = useBlockActions();
  const today = useToday();
  const { board, day, isBoards, isHabits, month, shared } = useRoute();
  const [floating, openFloating] = useFloatingWindow();
  const [draft, setDraft] = useState<{ key: number; values?: PlanValues }>(() => ({ key: 0, values: firstBlock() }));
  const [isAdding, setIsAdding] = useState(false);
  const active = current?.active ?? null;
  const isDayPage = !board && !isBoards && !isHabits && !month && !shared;
  const isHome = isDayPage && (!day || day === today);

  const isRunning = active?.status === "running";
  const isIdle = useIdle((isHome && isRunning) || !!board);

  useBlockEnd(active, actions.finish);

  // After sign-in the address still says #/login, and sign-out must lead to the landing page
  useEffect(() => {
    if (/^#\/(login|signup)$/.test(location.hash)) history.replaceState(null, "", "#/");
    const waiting = takeShared();
    if (waiting) location.replace(`#/shared/${waiting}`);
    forgetFirstBlock(); // the form has it now
  }, []);

  const newBlock = (values?: PlanValues) => {
    location.hash = "#/";
    setDraft((previous) => ({ key: previous.key + 1, values }));
    setIsAdding(true);
    // While a block runs, the form is in the Next list under the timer
    requestAnimationFrame(() => document.querySelector(".planner")?.scrollIntoView({ block: "center" }));
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      if (event.key === "n" && !(event.target as HTMLElement).closest("input, textarea")) {
        event.preventDefault();
        newBlock();
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  if (!current || !habits || todayBoard === undefined) return null;

  const page = ["app", isHome && "home", active && active.status !== "review" && "focus", isIdle && "idle"];
  return (
    <div className={page.filter(Boolean).join(" ")}>
      <TabTitle block={active} />
      <header>
        <a href="#/" className="brand">
          Stint
        </a>
        <nav aria-label="Pages">
          <a href="#/" aria-current={isHome ? "page" : undefined}>
            Today
          </a>
          <a href="#/habits" aria-current={isHabits ? "page" : undefined}>
            Habits
          </a>
          <a href={`#/month/${(month ?? day ?? today).slice(0, 7)}`} aria-current={month ? "page" : undefined}>
            Month
          </a>
          <a href="#/boards" aria-current={isBoards || board || shared ? "page" : undefined}>
            Boards
          </a>
        </nav>
        {!isHome && active && <HeaderClock block={active} />}
        <UserMenu />
      </header>
      {isHome && (
        <Stage
          active={active}
          actions={actions}
          draft={draft}
          onQueued={() => setDraft((previous) => ({ key: previous.key + 1 }))}
          onFloat={openFloating}
          beside={isWide && todayBoard && <TodayBoard board={todayBoard} />}
        />
      )}
      <main>
        {isDayPage && (
          <div className="side">
            <HabitChecklist
              habits={habits}
              day={day ?? today}
              today={today}
              hasActive={!!active}
              onCreateBlock={actions.create}
            />
            {isHome && !isWide && todayBoard && <TodayBoard board={todayBoard} />}
            {isHome && (
              <Queue
                blocks={current.queue}
                hasActive={!!active}
                actions={actions}
                draft={draft}
                isAdding={isAdding}
                onAdding={setIsAdding}
              />
            )}
          </div>
        )}
        {isHabits && <HabitsPage habits={habits} today={today} />}
        {month && <Month month={month} habits={habits} />}
        {isBoards && <BoardsPage />}
        {board && <BoardPage key={board} id={board} />}
        {shared && <SharedBoard shareKey={shared} isSignedIn />}
        {isDayPage && (
          <Day key={day ?? today} day={day ?? today} actions={actions} onAgain={newBlock} />
        )}
      </main>
      {floating && createPortal(<MiniTimer block={active} actions={actions} win={floating} />, floating.document.body)}
    </div>
  );
}

export const App = () => (
  <ToastProvider>
    <Pages />
  </ToastProvider>
);
