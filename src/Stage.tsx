import { CSSProperties, FormEvent, ReactNode, useEffect, useState } from "react";

import { BlockActions } from "./actions";
import { askToNotify } from "./alerts";
import { PlanForm, PlanValues, canAutoFocus, startingTag, submitOnModEnter } from "./forms";
import { Block, RESULTS, Result, clockText, dayKey, duration, remainingMs, timeOf, totalMs, useNow } from "./lib";
import { ScenePicker } from "./ScenePicker";
import { Scene, clockRoom, useScene } from "./scenes";
import { ThemeButton, useTheme } from "./theme";
import { Icon, Menu } from "./ui";

/** Full screen for the timer. iPhones have no element full screen, so the stage also covers the page with CSS. */
function useFullScreen() {
  const [isFull, setIsFull] = useState(false);
  useEffect(() => {
    const onChange = () => !document.fullscreenElement && setIsFull(false);
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setIsFull(false);
    document.addEventListener("fullscreenchange", onChange);
    addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      removeEventListener("keydown", onKey);
      if (document.fullscreenElement) void document.exitFullscreen();
    };
  }, []);

  const toggle = () => {
    setIsFull(!isFull);
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (!isFull) document.documentElement.requestFullscreen?.().catch(() => {});
  };
  return [isFull, toggle] as const;
}

/** Keeps the screen on. The browser drops the lock when the tab is hidden, so ask again when it is back. */
function useWakeLock(isOn: boolean) {
  useEffect(() => {
    if (!isOn || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    let isDone = false;
    const request = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        lock = await navigator.wakeLock.request("screen");
        if (isDone) void lock.release();
      } catch {
        // The system can refuse, for example on low battery
      }
    };
    void request();
    document.addEventListener("visibilitychange", request);
    return () => {
      isDone = true;
      document.removeEventListener("visibilitychange", request);
      void lock?.release();
    };
  }, [isOn]);
}

export function Clock({ text }: { text: string }) {
  // Fixed-width digits, because the typeface has no tabular figures
  const width = (text.length - 1) * 0.59 + 0.28;
  return (
    <div className="clock" role="timer" aria-label={`${text} left`} style={{ "--em": width } as CSSProperties}>
      {[...text].map((character, i) => (
        <i key={i} className={character === ":" ? "colon" : undefined}>
          {character}
        </i>
      ))}
    </div>
  );
}

function RunView(props: {
  block: Block;
  actions: BlockActions;
  isFull: boolean;
  onFull: () => void;
  onFloat?: () => void;
}) {
  const { block, actions } = props;
  const id = block._id;
  const now = useNow();
  const left = remainingMs(block, now);
  const isPaused = block.status === "paused";
  const share = Math.min(1, left / totalMs(block));
  const minutes = block.plannedMinutes + block.addedMinutes;
  const scene = useScene();
  const [isPicking, setIsPicking] = useState(false);
  const togglePause = () => (isPaused ? actions.resume({ id }) : actions.pause({ id }));

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      const target = event.target as HTMLElement;
      if (target.closest("input, textarea")) return;
      if (event.key === " " && !target.closest("button, a, summary")) {
        event.preventDefault();
        void togglePause();
      }
      if (event.key === "e") void actions.finish({ id });
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });

  return (
    <>
      <Scene name={scene} left={share} minutes={minutes} isStill={isPaused} />
      {isPicking && <ScenePicker left={share} minutes={minutes} onClose={() => setIsPicking(false)} />}
      <div className="run">
        <div className="about">
          <div>
            <h1>{block.title}</h1>
            {block.plan && <p className="lines">{block.plan}</p>}
          </div>
          <p className="ends">{isPaused ? "Paused" : `Ends at ${timeOf(now + left)}`}</p>
        </div>
        <Clock text={clockText(left)} />
        {/* Drop focus after a mouse click, so Space pauses and does not press the same button again */}
        <div
          className="controls row"
          onClick={(event) => event.detail && (document.activeElement as HTMLElement | null)?.blur()}
        >
          <button className="big" onClick={togglePause}>
            {isPaused ? "Resume" : "Pause"}
          </button>
          <button className="big quiet" onClick={() => actions.finish({ id })}>
            Finish
          </button>
          <button className="ghost" onClick={() => actions.extend({ id })}>
            Add 5 min
          </button>
          <Menu className="up" name="More timer options" label={<Icon name="more" />}>
            <button onClick={props.onFull}>
              {props.isFull ? "Exit full screen" : "Full screen"} <kbd>F</kbd>
            </button>
            {props.onFloat && !props.isFull && <button onClick={props.onFloat}>Keep on top of other windows</button>}
            <button onClick={() => setIsPicking(true)}>Timer style</button>
            <ThemeButton />
            <hr />
            <button className="danger" onClick={() => actions.remove(block)}>
              Discard this block
            </button>
          </Menu>
          {!props.isFull && (
            <button
              className="ghost end"
              onClick={() => document.querySelector("main")?.scrollIntoView({ behavior: "smooth" })}
            >
              Your day <Icon name="down" />
            </button>
          )}
        </div>
      </div>
    </>
  );
}

/** The three results save the block, so a review is one note and one click. */
function ReviewView({ block, actions }: { block: Block; actions: BlockActions }) {
  const noteKey = `stint-note-${block._id}`; // a reload must not lose a half-written note
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const outcome = String(new FormData(event.currentTarget).get("outcome")).trim();
    const button = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    void actions.review({ id: block._id, outcome, result: (button?.value || "done") as Result });
  };
  return (
    <form className="review" onSubmit={handleSubmit} onKeyDown={submitOnModEnter}>
      <div>
        <p>
          {duration(block.workedMs!)} worked, {block.plannedMinutes} min planned
        </p>
        <h1>{block.title}</h1>
        {block.plan && (
          <p className="lines">
            <b>Your plan</b>
            <br />
            {block.plan}
          </p>
        )}
      </div>
      <div>
        <label>
          What happened?
          <textarea
            name="outcome"
            rows={3}
            autoFocus={canAutoFocus}
            defaultValue={sessionStorage.getItem(noteKey) ?? ""}
            onChange={(event) => sessionStorage.setItem(noteKey, event.target.value)}
            placeholder="A few words are enough"
          />
        </label>
        <p className="ask">
          Did you do what you planned?
          {block.habitId && <span className="dim"> “Done” also marks your habit.</span>}
        </p>
        <div className="row">
          {(Object.entries(RESULTS) as [Result, string][]).map(([value, label]) => (
            <button key={value} value={value} className={value === "done" ? "big" : "big quiet"}>
              {label}
            </button>
          ))}
          <button type="button" className="ghost end" onClick={() => actions.extend({ id: block._id })}>
            Not finished? Add 5 min
          </button>
        </div>
      </div>
    </form>
  );
}

export function Stage(props: {
  active: Block | null;
  actions: BlockActions;
  draft: { key: number; values?: PlanValues };
  onQueued: () => void;
  onFloat?: () => void;
  /** Stands beside the form, and makes room for the timer. */
  beside?: ReactNode;
}) {
  const { active, actions, draft } = props;
  const beside = !active && props.beside;
  const scene = useScene();
  const isTimer = !!active && active.status !== "review";
  const [isFull, toggleFull] = useFullScreen();
  const [draftTag, setDraftTag] = useState(() => startingTag(draft.values));
  useWakeLock(isFull && active?.status === "running");
  useEffect(() => setDraftTag(startingTag(draft.values)), [draft, active?._id]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      if (event.key === "f" && active && !(event.target as HTMLElement).closest("input, textarea")) toggleFull();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });

  return (
    <section className={["stage", isFull && "full", beside && "pair", isTimer && clockRoom(scene)].filter(Boolean).join(" ")} data-tag={active?.tag ?? draftTag} aria-label="Timer">
      {!active && (
        <PlanForm
          key={draft.key}
          initial={draft.values}
          autoFocus
          onTag={setDraftTag}
          onSubmit={async (values, button) => {
            const start = button !== "later";
            if (start) askToNotify();
            if ((await actions.create({ ...values, day: dayKey(), start })) && !start) props.onQueued();
          }}
        >
          {/* Enter presses the first button, and CSS puts Start last */}
          <button className="big">Start</button>
          <button className="ghost first" value="later">
            Save for later
          </button>
        </PlanForm>
      )}
      {beside}
      {active?.status === "review" && <ReviewView key={active._id} block={active} actions={actions} />}
      {active && active.status !== "review" && (
        <RunView block={active} actions={actions} isFull={isFull} onFull={toggleFull} onFloat={props.onFloat} />
      )}
    </section>
  );
}

/** The small timer in the floating window. */
export function MiniTimer({ block, actions, win }: { block: Block | null; actions: BlockActions; win: Window }) {
  const now = useNow(win);
  const theme = useTheme(); // the floating window is a separate document
  const scene = useScene();
  if (!block || block.status === "review") {
    return (
      <section className="stage mini" data-theme={theme} data-tag={block?.tag ?? "work"}>
        <p>{block ? "Time is up. Write what happened." : "No block is running."}</p>
      </section>
    );
  }
  const left = remainingMs(block, now);
  const isPaused = block.status === "paused";
  return (
    <section className={["stage mini", clockRoom(scene)].filter(Boolean).join(" ")} data-theme={theme} data-tag={block.tag}>
      <Scene name={scene} left={Math.min(1, left / totalMs(block))} minutes={block.plannedMinutes + block.addedMinutes} isStill={isPaused} />
      <div className="run">
        <p>{block.title}</p>
        <Clock text={clockText(left)} />
        <button onClick={() => (isPaused ? actions.resume : actions.pause)({ id: block._id })}>
          {isPaused ? "Resume" : "Pause"}
        </button>
      </div>
    </section>
  );
}
