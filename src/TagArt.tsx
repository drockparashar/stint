import { CSSProperties, ReactNode } from "react";

import { TAGS, Tag } from "./lib";

// The outline and paper colours change with the theme, so the drawings read on light and dark grounds
const LINE = "var(--art-line)";
const PAPER = "var(--art-paper)";
const PRINT = "#3a2c25";
const CLAY = "#d98a62";
const DEEP_CLAY = "#bd7049";
const BLUE = "#69aedb";
const DEEP_BLUE = "#4d90bc";
const LAMPLIGHT = "#ecd08a";
const MAUVE = "#d48bae";

/** Each drawing stands on the bottom edge of a 200 by 200 box, so it rides on the colour below it. */
const DRAWINGS: Record<Tag, { level: number; drawing: ReactNode }> = {
  work: {
    level: 60,
    drawing: (
      <>
        <path d="M152 78 200 200H84L104 98Z" fill={LAMPLIGHT} />
        <path d="M66 190 36 112 104 50" fill="none" stroke={LINE} strokeWidth="10" strokeLinejoin="round" />
        <circle cx="36" cy="112" r="11" fill={BLUE} />
        <path d="M22 200c0-10 8-16 18-16h52c10 0 18 6 18 16Z" fill={LINE} />
        <g transform="translate(118 62) rotate(-25)">
          <path d="M-15 24a15 15 0 0 0 30 0Z" fill={PAPER} />
          <path d="M-40 26c0-58 80-58 80 0Z" fill={LINE} />
          <path d="M12-15c17 5 28 19 28 41H22c0-17-3-31-10-41Z" fill="#8a7466" />
          <rect x="-9" y="-30" width="18" height="16" rx="4" fill={LINE} />
        </g>
      </>
    ),
  },
  learn: {
    level: 34,
    drawing: (
      <>
        <rect x="24" y="168" width="152" height="32" rx="4" fill={LINE} />
        <path d="M60 174h116v20H60Z" fill={PAPER} />
        <path d="M60 184h116" stroke={PRINT} strokeOpacity="0.3" strokeWidth="2" />
        <rect x="40" y="136" width="132" height="32" rx="4" fill={CLAY} />
        <path d="M40 142h98v20H40Z" fill={PAPER} />
        <path d="M40 152h98" stroke={PRINT} strokeOpacity="0.3" strokeWidth="2" />
        <path d="M100 136C78 122 46 120 18 128V58c28-8 60-6 82 10 22-16 54-18 82-10v70c-28-8-60-6-82 8Z" fill={LINE} />
        <path d="M100 124C80 110 52 108 28 114V50c24-6 52-4 72 10Z" fill={PAPER} />
        <path d="M100 124c20-14 48-16 72-10V50c-24-6-52-4-72 10Z" fill="var(--art-shade)" />
        <path d="M42 68c15-2 30 0 44 7M42 84c15-2 30 0 44 7" fill="none" stroke={PRINT} strokeWidth="5" />
        <path d="M142 48h18v46l-9-8-9 8Z" fill={MAUVE} />
      </>
    ),
  },
  body: {
    level: 48,
    drawing: (
      <>
        <path d="M14 170 20 92c1-9 14-10 19-3 9 12 27 11 36-2l6-9c4-6 12-7 17-2l46 46c8 8 20 11 31 14 12 3 18 14 17 34Z" fill={CLAY} />
        <path d="M17 134c26 14 60 16 84 36H14Z" fill={LINE} />
        <path d="M144 122c8 8 20 11 31 14 12 3 18 14 17 34h-40c4-16 0-32-8-48Z" fill={DEEP_CLAY} />
        <path d="m88 104 18-14M102 118l18-14M116 132l18-14" stroke={PAPER} strokeWidth="8" strokeLinecap="round" />
        <path d="M10 166h184c3 14-3 22-16 22H26c-12 0-18-8-16-22Z" fill={PAPER} />
        <path d="M24 188h156c-3 8-8 12-16 12H40c-8 0-13-4-16-12Z" fill={LINE} />
      </>
    ),
  },
  life: {
    level: 24,
    drawing: (
      <>
        <path d="M66 70c-12-14 12-22 0-40M98 70c-12-14 12-22 0-40" fill="none" stroke={LINE} strokeWidth="7" strokeLinecap="round" />
        <path d="M134 116h16c34 0 34 52-14 54" fill="none" stroke={DEEP_BLUE} strokeWidth="14" />
        <path d="M26 92h112v72c0 22-14 36-36 36H62c-22 0-36-14-36-36Z" fill={BLUE} />
        <path d="M108 92h30v72c0 22-14 36-36 36h-12c12-6 18-18 18-36Z" fill={DEEP_BLUE} />
        <ellipse cx="82" cy="92" rx="56" ry="11" fill={PRINT} />
        <path d="M70 126c-10-12-28 2-14 16l14 13 14-13c14-14-4-28-14-16Z" fill={PAPER} />
      </>
    ),
  },
};

const WEEKS: Record<Tag, string> = { work: "1111100", learn: "0111011", body: "1010101", life: "0001111" };

/** One column per tag, each drained to a different level like the timer. `showWeek` adds a week of habit marks. */
export function TagArt({ showWeek }: { showWeek?: boolean }) {
  return (
    <div className="art" aria-hidden="true">
      {(Object.keys(DRAWINGS) as Tag[]).map((tag) => (
        <div key={tag} data-tag={tag}>
          <div style={{ "--level": `${DRAWINGS[tag].level}%` } as CSSProperties}>
            <svg viewBox="0 0 200 200">{DRAWINGS[tag].drawing}</svg>
            {showWeek && (
              <div className="week">
                {[...WEEKS[tag]].map((mark, i) => (
                  <i key={i} className={mark === "1" ? "on" : undefined} />
                ))}
              </div>
            )}
            <span>{TAGS[tag]}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
