import { useState } from "react";

import { BoardView } from "./BoardView";
import { BoardItem } from "./lib";
import { DOODLES, SHAPES, VINTAGE, artUrl } from "./library";
import { LOOKS, Look } from "./looks";

const TABS = ["Looks", "Doodles", "Vintage", "Shapes"] as const;

/** Art to add to the board: whole looks, single pieces of any look, drawings and shapes. */
export function Shelf(props: {
  /** One item, or all items of its group. */
  onAddItems: (items: BoardItem[]) => void;
  onAddLook: (look: Look) => void;
  onAddArt: (file: string) => void;
  onAddShape: (shape: string) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Looks");
  const files = tab === "Doodles" ? DOODLES : tab === "Vintage" ? VINTAGE : [];
  return (
    <aside className="shelf" aria-label="Art">
      <div className="head">
        <h2>Art</h2>
        <button className="ghost" onClick={props.onClose}>
          Close
        </button>
      </div>
      <div className="segments" role="group" aria-label="Kind of art">
        {TABS.map((name) => (
          <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}>
            {name}
          </button>
        ))}
      </div>
      <div className="pieces" key={tab}>
        {tab === "Looks" && (
          <>
            <p className="dim">Select one piece to add it. You can mix pieces from different looks.</p>
            {LOOKS.filter((look) => look.items.length).map((look) => (
              <section key={look.name}>
                <BoardView items={look.items} paper={look.paper} onPickItem={(item) => props.onAddItems(look.items.filter((one) => one === item || (item.group && one.group === item.group)))} />
                <div className="line">
                  <b>{look.name}</b>
                  <button className="quiet small end" onClick={() => props.onAddLook(look)}>
                    Add all
                  </button>
                </div>
              </section>
            ))}
          </>
        )}
        {files.map((file) => (
          <button key={file} className="piece" aria-label={`Add ${file.split(".")[0].replaceAll("-", " ")}`} onClick={() => props.onAddArt(file)}>
            <img src={artUrl(file)} alt="" loading="lazy" />
          </button>
        ))}
        {tab === "Shapes" &&
          Object.entries(SHAPES).map(([key, { name, path, w, h }]) => (
            <button key={key} className="piece" aria-label={`Add ${name}`} onClick={() => props.onAddShape(key)}>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ aspectRatio: `${w} / ${h}` }} aria-hidden="true">
                <path d={path} fill="currentColor" />
              </svg>
            </button>
          ))}
      </div>
    </aside>
  );
}
