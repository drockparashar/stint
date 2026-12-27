import { ReactNode } from "react";

import { Block } from "./lib";

/** One quiet line per block. The details and the actions are inside, one click away. */
export function BlockRow(props: {
  block: Block;
  time?: string;
  note?: string;
  meta: ReactNode;
  action?: ReactNode;
  isOpen: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const { block, isOpen } = props;
  return (
    <li className={isOpen ? "block open" : "block"} data-tag={block.tag}>
      <div className="line">
        <button className="summary" aria-expanded={isOpen} onClick={props.onToggle}>
          {props.time && <span className="time dim">{props.time}</span>}
          <span className="swatch" />
          <span className="name">
            <b>{block.title}</b>
            {!isOpen && props.note && <span className="dim">{props.note}</span>}
          </span>
          <span className="meta dim">{props.meta}</span>
        </button>
        {props.action}
      </div>
      {isOpen && <div className="detail">{props.children}</div>}
    </li>
  );
}
