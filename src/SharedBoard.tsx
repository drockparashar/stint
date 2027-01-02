import { useQuery } from "convex/react";

import { api } from "../convex/_generated/api";
import { BoardView } from "./BoardView";
import { useBoardActions } from "./actions";
import { FONTS_URL } from "./boardText";
import { keepShared } from "./sharing";

/** The page behind a shared link. `isSignedIn` decides whether the visitor can add the board now. */
export function SharedBoard({ shareKey, isSignedIn }: { shareKey: string; isSignedIn: boolean }) {
  const board = useQuery(api.boards.shared, { key: shareKey });
  const { addShared } = useBoardActions();
  if (board === undefined) return null;
  if (!board) return <p>This board is not shared. The link can be wrong, or the owner stopped sharing.</p>;

  return (
    <section className="board-page shared-page">
      <link rel="stylesheet" href={FONTS_URL} />
      <div className="top row">
        <div className="name">
          <h1>{board.name}</h1>
          <span className="dim">{board.sharedBy ? `Shared by ${board.sharedBy}` : "Your own board, as others see it"}</span>
        </div>
        {!isSignedIn && (
          <a className="button end" href="#/login" onClick={() => keepShared(shareKey)}>
            Sign in to add it
          </a>
        )}
        {isSignedIn && !board.isMine && (
          <button className="end" onClick={() => addShared({ key: shareKey })}>
            Add to my boards
          </button>
        )}
        {board.isMine && (
          <a className="button quiet end" href="#/boards">
            See it in your boards
          </a>
        )}
      </div>
      <BoardView items={board.items} pictures={board.pictures} paper={board.paper} playing="all" />
    </section>
  );
}
