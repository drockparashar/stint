import { useMutation } from "convex/react";
import { FunctionArgs, FunctionReference, FunctionReturnType } from "convex/server";
import { OptimisticUpdate } from "convex/browser";
import { ReactNode, createContext, useContext, useEffect, useState } from "react";

import { api } from "../convex/_generated/api";
import { withDay } from "./streaks";
import { Block, Habit } from "./lib";

type Message = { text: string; undo?: () => void };

const ToastContext = createContext<(message: Message) => void>(() => {});

export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<Message | null>(null);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), 8000);
    return () => clearTimeout(timer);
  }, [message]);

  return (
    <ToastContext value={setMessage}>
      {children}
      <div className="toast" role="status">
        {message && (
          <p>
            {message.text}
            {message.undo && (
              <button
                onClick={() => {
                  message.undo!();
                  setMessage(null);
                }}
              >
                Undo
              </button>
            )}
          </p>
        )}
      </div>
    </ToastContext>
  );
}

/** Reports failures. Resolves to true when the change is saved. */
function useAction<M extends FunctionReference<"mutation">>(
  reference: M,
  optimistic?: OptimisticUpdate<FunctionArgs<M>>,
) {
  const toast = useToast();
  const mutation = useMutation(reference);
  const mutate = (optimistic ? mutation.withOptimisticUpdate(optimistic) : mutation) as (args: FunctionArgs<M>) => Promise<FunctionReturnType<M>>;
  return async (args: FunctionArgs<M>) => {
    try {
      await mutate(args);
      return true;
    } catch (error) {
      console.error(error);
      toast({ text: "That did not save. Try again." });
      return false;
    }
  };
}

export function useBlockActions() {
  const toast = useToast();
  const edit = useAction(api.blocks.edit);
  const remove = useAction(api.blocks.remove);
  const restore = useAction(api.blocks.restore);

  return {
    create: useAction(api.blocks.create),
    start: useAction(api.blocks.start),
    pause: useAction(api.blocks.pause),
    resume: useAction(api.blocks.resume),
    extend: useAction(api.blocks.extend),
    finish: useAction(api.blocks.finish),
    review: useAction(api.blocks.review),
    edit: async (block: Block, fields: Partial<Omit<Parameters<typeof edit>[0], "id">>) => {
      const { _id: id, title, plan, tag, outcome, result } = block;
      const before = {
        id,
        title,
        plan,
        tag,
        outcome,
        result,
        ...(block.status === "queued" && { plannedMinutes: block.plannedMinutes }),
      };
      const saved = await edit({ ...before, ...fields });
      if (saved) toast({ text: "Block saved.", undo: () => void edit(before) });
      return saved;
    },
    remove: async (block: Block) => {
      const { _id, _creationTime, userId, ...fields } = block;
      if (await remove({ id: _id })) {
        toast({ text: `Deleted “${block.title}”.`, undo: () => void restore({ block: fields }) });
      }
    },
  };
}

export type BlockActions = ReturnType<typeof useBlockActions>;

export function useHabitActions() {
  const toast = useToast();
  const setDeleted = useAction(api.habits.setDeleted);
  return {
    create: useAction(api.habits.create),
    edit: useAction(api.habits.edit),
    /** Shows the mark at once, before the server answers. */
    setDay: useAction(api.habits.setDay, (store, { id, day, status }) => {
      const habits = store.getQuery(api.habits.list);
      if (!habits) return;
      const next = habits.map((habit) => (habit._id === id ? { ...habit, days: withDay(habit.days, day, status) } : habit));
      store.setQuery(api.habits.list, {}, next);
    }),
    remove: async ({ _id: id, name }: Habit) => {
      if (await setDeleted({ id, isDeleted: true })) {
        toast({ text: `Deleted “${name}”.`, undo: () => void setDeleted({ id, isDeleted: false }) });
      }
    },
  };
}
