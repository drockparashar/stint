import { FormEvent, KeyboardEvent, ReactNode, useState } from "react";

import { Block, RESULTS, Result, TAGS, TAG_KEYS, Tag } from "./lib";
import { Icon, Menu } from "./ui";

export type PlanValues = Pick<Block, "title" | "plan" | "tag" | "plannedMinutes">;

const LENGTHS = [15, 25, 50, 90];
const LAST_KEY = "stint-last";

/** The last length and tag, so most blocks need only a name. */
function lastUsed(): Pick<PlanValues, "tag" | "plannedMinutes"> {
  return { tag: "work", plannedMinutes: 25, ...JSON.parse(localStorage.getItem(LAST_KEY) ?? "{}") };
}

export const startingTag = (values?: PlanValues) => values?.tag ?? lastUsed().tag;

const text = (data: FormData, name: string) => String(data.get(name) ?? "").trim();

// A phone would open its keyboard, so only focus where there is a mouse
export const canAutoFocus = matchMedia("(hover: hover)").matches;

/** Enter adds a line in a textarea, so Cmd or Ctrl with Enter submits. */
export function submitOnModEnter(event: KeyboardEvent<HTMLFormElement>) {
  if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
    event.preventDefault();
    event.currentTarget.requestSubmit();
  }
}

export function TagMenu({ tag, onChange }: { tag: Tag; onChange: (tag: Tag) => void }) {
  return (
    <Menu
      className="chip"
      name={`Tag: ${TAGS[tag]}`}
      label={
        <>
          <span className="swatch" data-tag={tag} />
          {TAGS[tag]}
          <Icon name="down" />
        </>
      }
    >
      {TAG_KEYS.map((key) => (
        <button key={key} type="button" aria-pressed={key === tag} onClick={() => onChange(key)}>
          <span className="swatch" data-tag={key} />
          {TAGS[key]}
        </button>
      ))}
    </Menu>
  );
}

export const toMinutes = (input: string) => Math.min(480, Math.max(1, Math.round(Number(input)) || 25));

/** `canBeEmpty` adds "No timer", for habits. */
export function LengthMenu(props: { input: string; canBeEmpty?: boolean; onChange: (input: string) => void }) {
  const isEmpty = !!props.canBeEmpty && !props.input.trim();
  const minutes = toMinutes(props.input);
  return (
    <Menu
      className="chip"
      name={isEmpty ? "Length: no timer" : `Length: ${minutes} minutes`}
      label={
        <>
          {isEmpty ? "No timer" : `${minutes} min`}
          <Icon name="down" />
        </>
      }
    >
      {props.canBeEmpty && (
        <button type="button" aria-pressed={isEmpty} onClick={() => props.onChange("")}>
          No timer
        </button>
      )}
      {LENGTHS.map((length) => (
        <button
          key={length}
          type="button"
          aria-pressed={!isEmpty && length === minutes}
          onClick={() => props.onChange(String(length))}
        >
          {length} min
        </button>
      ))}
      <label className="other">
        Other
        <input inputMode="numeric" value={props.input} onChange={(event) => props.onChange(event.target.value)} />
        min
      </label>
    </Menu>
  );
}

export function PlanForm(props: {
  initial?: PlanValues;
  autoFocus?: boolean;
  onTag?: (tag: Tag) => void;
  onSubmit: (values: PlanValues, button: string) => unknown;
  /** The first button is the one that Enter presses. */
  children: ReactNode;
}) {
  const [values] = useState(() => ({ ...lastUsed(), ...props.initial }));
  const [tag, setTag] = useState(values.tag);
  const [input, setInput] = useState(String(values.plannedMinutes));
  const minutes = toMinutes(input);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const button = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const title = text(data, "title");
    if (!title) return;
    localStorage.setItem(LAST_KEY, JSON.stringify({ tag, plannedMinutes: minutes }));
    void props.onSubmit({ title, plan: text(data, "plan"), tag, plannedMinutes: minutes }, button?.value ?? "");
  };

  return (
    <form className="planner" onSubmit={handleSubmit}>
      <input
        className="title"
        name="title"
        required
        maxLength={120}
        autoComplete="off"
        autoFocus={props.autoFocus && canAutoFocus}
        defaultValue={props.initial?.title}
        placeholder="What will you work on?"
        aria-label="Block name"
      />
      <input
        className="plan"
        name="plan"
        maxLength={500}
        autoComplete="off"
        defaultValue={props.initial?.plan}
        placeholder="What does done look like? (optional)"
        aria-label="Plan (optional)"
      />
      <div className="row">
        <LengthMenu input={input} onChange={setInput} />
        <TagMenu
          tag={tag}
          onChange={(next) => {
            setTag(next);
            props.onTag?.(next);
          }}
        />
        <div className="row end">{props.children}</div>
      </div>
    </form>
  );
}

export function EditFinishedForm(props: {
  block: Block;
  onSave: (fields: { title: string; plan: string; tag: Tag; outcome: string; result: Result }) => unknown;
  onCancel: () => void;
}) {
  const { block } = props;
  const [tag, setTag] = useState(block.tag);
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const title = text(data, "title");
    if (!title) return;
    void props.onSave({
      title,
      plan: text(data, "plan"),
      tag,
      outcome: text(data, "outcome"),
      result: data.get("result") as Result,
    });
  };
  return (
    <form className="editor" onSubmit={handleSubmit} onKeyDown={submitOnModEnter}>
      <label>
        Name
        <input name="title" required maxLength={120} autoComplete="off" autoFocus defaultValue={block.title} />
      </label>
      <label>
        Plan
        <textarea name="plan" rows={1} defaultValue={block.plan} />
      </label>
      <label>
        What happened
        <textarea name="outcome" rows={1} defaultValue={block.outcome} />
      </label>
      <div className="row">
        <fieldset className="segments">
          <legend className="hidden">Result</legend>
          {(Object.entries(RESULTS) as [Result, string][]).map(([value, label]) => (
            <label key={value}>
              <input type="radio" name="result" value={value} defaultChecked={value === block.result} />
              {label}
            </label>
          ))}
        </fieldset>
        <TagMenu tag={tag} onChange={setTag} />
        <div className="row end">
          <button type="button" className="ghost" onClick={props.onCancel}>
            Cancel
          </button>
          <button>Save</button>
        </div>
      </div>
    </form>
  );
}
