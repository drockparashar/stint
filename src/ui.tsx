import { ReactNode, useEffect, useRef } from "react";

const ICONS = {
  left: "M12 5l-5 5 5 5",
  right: "M8 5l5 5-5 5",
  down: "M5 8l5 5 5-5",
  check: "M5 10.5l3.5 3.5L15 6.5",
  more: "M4.5 10h.01M10 10h.01M15.5 10h.01",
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
