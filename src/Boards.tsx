import { useMutation, useQuery } from "convex/react";
import { useState } from "react";

import { api } from "../convex/_generated/api";
import { BoardView } from "./BoardView";
import { useIsWide } from "./Habits";
import { useBoardActions, useDownload, useToast } from "./actions";
import { FONTS_URL } from "./boardText";
import { Board } from "./lib";
import { LOOKS, Look, copyItems } from "./looks";
import { Icon, Menu } from "./ui";

/** The chosen board on the Today page. It loads only the small copies of the photos. */
export function TodayBoard({ board }: { board: Board }) {
  return (
    <a className="today-board" href={`#/board/${board._id}`} aria-label={`Open your board ${board.name}`}>
      <link rel="stylesheet" href={FONTS_URL} />
      <BoardView items={board.items} pictures={board.pictures} paper={board.paper} />
    </a>
  );
}

export function BoardsPage() {
  const boards = useQuery(api.boards.list);
  const today = useQuery(api.boards.today);
  const create = useMutation(api.boards.create);
  const { copyLink, remove, removeShared, showOnToday, stopSharing } = useBoardActions();
  const download = useDownload();
  const toast = useToast();
  const isWide = useIsWide();
  const [isChoosing, setIsChoosing] = useState(false);
  if (!boards) return null;
  const hasLooks = isWide && (isChoosing || !boards.length);

  const start = async ({ name, paper, items }: Look) => {
    try {
      const id = await create({ name: items.length ? name : "New board", paper, items: await copyItems(items) });
      location.hash = `#/board/${id}`;
    } catch (error) {
      console.error(error);
      toast({ text: "That did not save. Try again." });
    }
  };

  const own = boards.filter((board) => !board.sharedBy);
  const shared = boards.filter((board) => board.sharedBy);
  const card = (board: Board) => {
    const isOnToday = board._id === today?._id;
    const status = [board.sharedBy ? `By ${board.sharedBy}` : board.shareKey && "Shared", isOnToday && "On Today"];
    return (
      <li key={board._id}>
        <a href={`#/board/${board._id}`} aria-label={board.name}>
          <BoardView items={board.items} pictures={board.pictures} paper={board.paper} />
        </a>
        <div className="line">
          <div className="caption">
            <b>{board.name}</b>
            <span className="dim">{status.filter(Boolean).join(", ")}</span>
          </div>
          <Menu className="right end" name={`${board.name} options`} label={<Icon name="more" />}>
            <button onClick={() => showOnToday({ id: isOnToday ? null : board._id })}>{isOnToday ? "Hide from Today" : "Show on Today"}</button>
            <button onClick={() => download(board)}>Download</button>
            {board.sharedBy ? (
              <button className="danger" onClick={() => removeShared(board)}>
                Remove from my boards
              </button>
            ) : (
              <>
                <button onClick={() => copyLink(board)}>{board.shareKey ? "Copy link" : "Share with a link"}</button>
                {board.shareKey && <button onClick={() => stopSharing(board._id)}>Stop sharing</button>}
                <button className="danger" onClick={() => remove(board)}>
                  Delete
                </button>
              </>
            )}
          </Menu>
        </div>
      </li>
    );
  };

  return (
    <section className="boards-page">
      <link rel="stylesheet" href={FONTS_URL} />
      <div className="head">
        <h1>{hasLooks ? "Choose a look" : "Boards"}</h1>
        {isWide && !!boards.length && (
          <button className={isChoosing ? "ghost" : "end"} onClick={() => setIsChoosing(!isChoosing)}>
            {isChoosing ? "Cancel" : "New board"}
          </button>
        )}
      </div>
      {!boards.length && !isWide && <p>Make your first board on a larger screen.</p>}
      {hasLooks ? (
        <ul>
          {LOOKS.map((look) => (
            <li key={look.name}>
              <button className="look" onClick={() => start(look)}>
                <BoardView items={look.items} paper={look.paper} />
                <b>{look.name}</b>
                <span className="dim">{look.note}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <>
          {!!shared.length && !!own.length && <h2>Your boards</h2>}
          {!!own.length && <ul>{own.map(card)}</ul>}
          {!!shared.length && (
            <>
              <h2>Shared with you</h2>
              <ul>{shared.map(card)}</ul>
            </>
          )}
        </>
      )}
    </section>
  );
}
