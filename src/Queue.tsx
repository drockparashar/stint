import { useState } from "react";

import { Id } from "../convex/_generated/dataModel";
import { BlockRow } from "./BlockRow";
import { BlockActions } from "./actions";
import { askToNotify } from "./alerts";
import { PlanForm, PlanValues } from "./forms";
import { Block, dayKey } from "./lib";

export function Queue(props: {
  blocks: Block[];
  hasActive: boolean;
  actions: BlockActions;
  draft: { key: number; values?: PlanValues };
  isAdding: boolean;
  onAdding: (isAdding: boolean) => void;
}) {
  const { blocks, hasActive, actions, draft } = props;
  const [open, setOpen] = useState<Id<"blocks"> | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const isAdding = hasActive && props.isAdding;
  if (!blocks.length && !hasActive) return null;

  const start = (block: Block) => {
    askToNotify();
    void actions.start({ id: block._id, day: dayKey() });
  };

  return (
    <section className="next">
      <div className="head">
        <h2>Next</h2>
        {hasActive && !isAdding && (
          <button className="ghost" onClick={() => props.onAdding(true)}>
            Add
          </button>
        )}
      </div>
      {isAdding && (
        <PlanForm
          key={draft.key}
          initial={draft.values}
          autoFocus
          onSubmit={async (values) => {
            if (await actions.create({ ...values, day: dayKey(), start: false })) props.onAdding(false);
          }}
        >
          <button>Add</button>
          <button type="button" className="ghost first" onClick={() => props.onAdding(false)}>
            Cancel
          </button>
        </PlanForm>
      )}
      <ul>
        {blocks.map((block) => {
          const isOpen = open === block._id;
          return (
            <BlockRow
              key={block._id}
              block={block}
              note={block.plan}
              meta={`${block.plannedMinutes} min`}
              isOpen={isOpen}
              onToggle={() => {
                setOpen(isOpen ? null : block._id);
                setIsEditing(false);
              }}
              action={
                !hasActive && (
                  <button className="quiet small" aria-label={`Start ${block.title}`} onClick={() => start(block)}>
                    Start
                  </button>
                )
              }
            >
              {isEditing ? (
                <PlanForm
                  initial={block}
                  autoFocus
                  onSubmit={async (values) => {
                    if (await actions.edit(block, values)) setIsEditing(false);
                  }}
                >
                  <button>Save</button>
                  <button type="button" className="ghost first" onClick={() => setIsEditing(false)}>
                    Cancel
                  </button>
                </PlanForm>
              ) : (
                <>
                  {block.plan && <p className="lines">{block.plan}</p>}
                  <div className="row">
                    <button className="quiet small" onClick={() => setIsEditing(true)}>
                      Edit
                    </button>
                    <button className="ghost small danger end" onClick={() => actions.remove(block)}>
                      Delete
                    </button>
                  </div>
                </>
              )}
            </BlockRow>
          );
        })}
      </ul>
      {!blocks.length && !isAdding && <p className="dim">Add a block here to do it later.</p>}
    </section>
  );
}
