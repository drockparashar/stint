import { useMutation } from "convex/react";
import { FunctionArgs, FunctionReference, FunctionReturnType } from "convex/server";
import { OptimisticUpdate } from "convex/browser";
import { ReactNode, createContext, useContext, useEffect, useState } from "react";

import { api } from "../convex/_generated/api";
import { downloadBoard } from "./download";
import { withDay } from "./streaks";
import { Block, Board, Habit } from "./lib";
import { shareUrl } from "./sharing";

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

export function useBoardActions() {
  const toast = useToast();
  const setDeleted = useAction(api.boards.setDeleted);
  const share = useAction(api.boards.share);
  const stopSharing = useAction(api.boards.stopSharing);
  const addShared = useAction(api.boards.addShared);
  const removeShared = useAction(api.boards.removeShared);
  return {
    /** Shows the change at once, before the server answers. */
    edit: useAction(api.boards.edit, (store, { id, ...changes }) => {
      const board = store.getQuery(api.boards.get, { id });
      if (board) store.setQuery(api.boards.get, { id }, { ...board, ...changes });
    }),
    showOnToday: useAction(api.boards.showOnToday),
    /** Shares the board if it is not shared yet, and copies its link. */
    copyLink: async ({ _id: id, shareKey }: Pick<Board, "_id" | "shareKey">) => {
      const key = shareKey ?? crypto.randomUUID();
      const copy = navigator.clipboard.writeText(shareUrl(key)).then(
        () => true,
        () => false,
      );
      if (!shareKey && !(await share({ id, key }))) return;
      const isCopied = await copy;
      toast({
        text: isCopied
          ? "Link copied. Anyone with the link can see this board."
          : "The browser blocked the copy. Open the board, and copy the link from Share.",
      });
    },
    stopSharing: async (id: Board["_id"]) => {
      if (await stopSharing({ id })) toast({ text: "Sharing stopped. The old link does not work now." });
    },
    addShared,
    removeShared: async ({ _id: id, name, shareKey }: Pick<Board, "_id" | "name" | "shareKey">) => {
      if (await removeShared({ id })) toast({ text: `Removed “${name}”.`, undo: () => void addShared({ key: shareKey! }) });
    },
    remove: async ({ _id: id, name }: Pick<Board, "_id" | "name">) => {
      if (await setDeleted({ id, isDeleted: true })) {
        toast({ text: `Deleted “${name}”.`, undo: () => void setDeleted({ id, isDeleted: false }) });
      }
    },
  };
}

export function useDownload() {
  const toast = useToast();
  return async (board: Parameters<typeof downloadBoard>[0]) => {
    try {
      await downloadBoard(board);
    } catch (error) {
      console.error(error);
      toast({ text: "The download did not work. Try again." });
    }
  };
}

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
