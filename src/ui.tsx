import { ReactNode, useEffect, useRef } from "react";

const ICONS = {
  left: "M12 5l-5 5 5 5",
  right: "M8 5l5 5-5 5",
  down: "M5 8l5 5 5-5",
  check: "M5 10.5l3.5 3.5L15 6.5",
  more: "M4.5 10h.01M10 10h.01M15.5 10h.01",
  "share-out": "M10 12.5V3M6.5 6L10 2.5 13.5 6M5 9.5v7h10v-7",
  download: "M10 3v9.5M6 9l4 4 4-4M4 16.5h12",
  "align-left": "M4 5h12M4 10h7M4 15h10",
  "align-center": "M4 5h12M6.5 10h7M5 15h10",
  "align-right": "M4 5h12M9 10h7M6 15h10",
  "line-left": "M4 3v14M8 7h8M8 13h5",
  "line-across": "M10 3v14M5 7h10M7 13h6",
  "line-right": "M16 3v14M4 7h8M7 13h5",
  "line-top": "M3 4h14M7 8v8M13 8v5",
  "line-down": "M3 10h14M7 5v10M13 7v6",
  "line-bottom": "M3 16h14M7 4v8M13 7v5",
};

export const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg className={`icon ${name}`} viewBox="0 0 20 20" aria-hidden="true">
    <path d={ICONS[name]} />
  </svg>
);

/** A button that opens a small panel. Closes on a choice, an outside click, or Escape. */
export function Menu(props: { label: ReactNode; name?: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = () => ref.current?.removeAttribute("open");
    const onPointer = (event: PointerEvent) => !ref.current?.contains(event.target as Node) && close();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !ref.current?.open) return;
      close();
      ref.current.querySelector("summary")?.focus();
    };
    addEventListener("pointerdown", onPointer);
    addEventListener("keydown", onKey);
    return () => {
      removeEventListener("pointerdown", onPointer);
      removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <details ref={ref} className={`menu ${props.className ?? ""}`}>
      <summary aria-label={props.name}>{props.label}</summary>
      <div
        className="panel"
        onClick={(event) => (event.target as HTMLElement).closest("button, a") && ref.current?.removeAttribute("open")}
      >
        {props.children}
      </div>
    </details>
  );
}
