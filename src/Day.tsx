import { useQuery } from "convex/react";
import { useState } from "react";

import { api } from "../convex/_generated/api";
import { Id } from "../convex/_generated/dataModel";
import { BlockRow } from "./BlockRow";
import { TagArt } from "./TagArt";
import { BlockActions, useToast } from "./actions";
import { EditFinishedForm, PlanValues } from "./forms";
import { Block, RESULTS, dayMarkdown, dayTitle, duration, parseDay, shiftDay, sum, timeOf, useToday } from "./lib";
import { Icon, Menu } from "./ui";

const HOUR = 3_600_000;

/** The day drawn to scale. Shows 7:00 to 22:00, and more when a block falls outside. */
function Strip({ day, blocks }: { day: string; blocks: Block[] }) {
  const midnight = parseDay(day).getTime();
  const spans = blocks.map((block) => ({
    block,
    start: (block.startedAt! - midnight) / HOUR,
    end: (block.endsAt! - midnight) / HOUR,
  }));
  const from = Math.max(0, Math.min(7, ...spans.map((span) => Math.floor(span.start))));
  const to = Math.min(30, Math.max(22, ...spans.map((span) => Math.ceil(span.end))));
  const left = (hour: number) => `${((hour - from) / (to - from)) * 100}%`;
  const ticks = Array.from({ length: to - from + 1 }, (_, i) => from + i).filter(
    (hour) => hour % 3 === 0 && hour < to - 1,
  );
  return (
    <div className="strip" aria-hidden="true">
      <div>
        {spans.map(({ block, start, end }) => (
          <b
            key={block._id}
            data-tag={block.tag}
            title={block.title}
            style={{ left: left(start), width: `${((Math.min(end, to) - start) / (to - from)) * 100}%` }}
          />
        ))}
      </div>
      {ticks.map((hour) => (
        <span key={hour} style={{ left: left(hour) }}>
          {hour % 24}:00
        </span>
      ))}
    </div>
  );
}

/** The record of one day. The landing page shows a sample day, which has no actions. */
export function DayRecord(props: {
  day: string;
  blocks: Block[];
  actions?: BlockActions;
  onAgain?: (values: PlanValues) => void;
}) {
  const { blocks, actions } = props;
  const [open, setOpen] = useState<Id<"blocks"> | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  return (
    <>
      <Strip day={props.day} blocks={blocks} />
      <ul>
        {blocks.map((block) => {
          const isOpen = open === block._id;
          return (
            <BlockRow
              key={block._id}
              block={block}
              time={timeOf(block.startedAt!)}
              note={block.outcome || block.plan}
              meta={
                <>
                  {block.result !== "done" && <span className="result">{RESULTS[block.result!]}</span>}
                  {duration(block.workedMs!)}
                </>
              }
              isOpen={isOpen}
              onToggle={() => {
                setOpen(isOpen ? null : block._id);
                setIsEditing(false);
              }}
            >
              {isEditing && actions ? (
                <EditFinishedForm
                  block={block}
                  onCancel={() => setIsEditing(false)}
                  onSave={async (fields) => {
                    if (await actions.edit(block, fields)) setIsEditing(false);
                  }}
                />
              ) : (
                <>
                  <dl>
                    <div>
                      <dt>Plan</dt>
                      <dd className="lines">{block.plan || <span className="dim">No plan</span>}</dd>
                    </div>
                    <div>
                      <dt>What happened</dt>
                      <dd className="lines">{block.outcome || <span className="dim">No note</span>}</dd>
                    </div>
                  </dl>
                  <p className="dim">
                    {timeOf(block.startedAt!)} to {timeOf(block.endsAt!)}, {block.plannedMinutes} min planned
                  </p>
                  {actions && (
                    <div className="row">
                      <button className="quiet small" onClick={() => props.onAgain?.(block)}>
                        Do it again
                      </button>
                      <button className="ghost small" onClick={() => setIsEditing(true)}>
                        Edit
                      </button>
                      <button className="ghost small danger end" onClick={() => actions.remove(block)}>
                        Delete
                      </button>
                    </div>
                  )}
                </>
              )}
            </BlockRow>
          );
        })}
      </ul>
    </>
  );
}

export function Day(props: { day: string; actions: BlockActions; onAgain: (values: PlanValues) => void }) {
  const { day } = props;
  const blocks = useQuery(api.blocks.byDay, { day });
  const today = useToday();
  const toast = useToast();
  const after = shiftDay(day, 1);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(dayMarkdown(day, blocks!));
      toast({ text: "Day copied as Markdown." });
    } catch {
      toast({ text: "The browser blocked the copy." });
    }
  };

  return (
    <section className="day">
      <div className="head">
        <h2>{day === today ? "Today" : dayTitle(day)}</h2>
        <nav className="arrows" aria-label="Days">
          <a href={`#/day/${shiftDay(day, -1)}`} aria-label="Day before">
            <Icon name="left" />
          </a>
          {day < today && (
            <a href={after === today ? "#/" : `#/day/${after}`} aria-label="Day after">
              <Icon name="right" />
            </a>
          )}
        </nav>
        {!!blocks?.length && (
          <>
            <p className="total">
              {duration(sum(blocks.map((block) => block.workedMs!)))}{" "}
              <span className="dim">
                worked, {duration(sum(blocks.map((block) => block.plannedMinutes * 60_000)))} planned
              </span>
            </p>
            <Menu className="right" name="Day options" label={<Icon name="more" />}>
              <button onClick={copy}>Copy day as Markdown</button>
            </Menu>
          </>
        )}
      </div>
      {!!blocks?.length && <DayRecord {...props} blocks={blocks} />}
      {blocks?.length === 0 && (
        <div className="empty">
          <p>{day === today ? "Nothing finished yet. Your blocks appear here as you complete them." : "No blocks on this day."}</p>
          {day === today && <TagArt />}
        </div>
      )}
    </section>
  );
}
