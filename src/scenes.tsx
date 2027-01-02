import { CSSProperties, ReactNode, useId, useSyncExternalStore } from "react";

/** The ways to show the time that is left. Every scene uses only the colours of the tag. */
export const SCENES = {
  drain: "Drain",
  tide: "Tide",
  sundown: "Sundown",
  moon: "Moon",
  disk: "Disk",
  glow: "Glow",
  rings: "Rings",
  bloom: "Bloom",
  boat: "Sailboat",
  balloon: "Balloon",
  candle: "Candle",
  plant: "Plant",
  stones: "Stones",
  coffee: "Coffee",
};
export type SceneName = keyof typeof SCENES;

const STORAGE_KEY = "stint-timer-style";
const CHANGE = "stint-timer-style-change";

function subscribe(onChange: () => void) {
  addEventListener(CHANGE, onChange);
  return () => removeEventListener(CHANGE, onChange);
}
function getScene(): SceneName {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved && saved in SCENES ? (saved as SceneName) : "drain";
}
export const useScene = () => useSyncExternalStore(subscribe, getScene);

export function saveScene(name: SceneName) {
  localStorage.setItem(STORAGE_KEY, name);
  dispatchEvent(new Event(CHANGE));
}

const vars = (values: Record<`--${string}`, string | number>) => values as CSSProperties;
const TAG = "var(--tag)";
const MID = "var(--mid)";
const MARK = "var(--mark)";
const FAINT = "var(--faint)";

/** Four equal waves. The animation moves it by one wave, so the loop has no visible start. */
const Crest = ({ className = "" }: { className?: string }) => (
  <svg className={`crest ${className}`} viewBox="0 0 3200 100" preserveAspectRatio="none">
    <path d="M0 50Q200 0 400 50T800 50T1200 50T1600 50T2000 50T2400 50T2800 50T3200 50V101H0Z" />
  </svg>
);

/** A round picture in the middle, as large as the shorter side of the screen allows. */
const Round = ({ children }: { children: ReactNode }) => (
  <svg className="round" viewBox="0 0 900 900">
    {children}
  </svg>
);

/** A thing beside the clock, or below it on a tall screen. */
const Thing = ({ viewBox, children }: { viewBox: string; children: ReactNode }) => (
  <svg className="thing" viewBox={viewBox} preserveAspectRatio="xMidYMax meet">
    {children}
  </svg>
);

const Tide = ({ left }: { left: number }) => (
  <div className="water" style={{ height: `${left * 100}%` }}>
    <Crest className="back" />
    <Crest />
  </div>
);

const Sundown = ({ left }: { left: number }) => (
  <svg className="cover" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">
    <rect width="1600" height="900" fill={TAG} opacity={(1 - left) * 0.35} />
    <circle cx="860" cy={210 + (1 - left) * 700} r="235" fill={MID} />
    <path d="M0 690C260 590 520 600 800 680S1330 760 1600 650V900H0Z" fill={TAG} />
    <path d="M0 800C320 700 640 730 940 800S1400 850 1600 780V900H0Z" fill={MID} />
  </svg>
);

const Moon = ({ left }: { left: number }) => (
  <Round>
    {[[-250, 250, 5], [-120, 690, 4], [40, 120, 4], [905, 150, 5], [1050, 430, 4], [880, 800, 5], [1160, 700, 3], [-330, 560, 3]].map(([x, y, r]) => (
      <circle key={x} className="twinkle" cx={x} cy={y} r={r} fill={MARK} style={{ animationDelay: `${-y / 100}s` }} />
    ))}
    <circle cx="450" cy="450" r="385" fill={FAINT} />
    <path d={`M450 65A385 385 0 0 1 450 835A${385 * Math.abs(2 * left - 1)} 385 0 0 ${left > 0.5 ? 1 : 0} 450 65Z`} fill={TAG} />
  </Round>
);

function Disk({ left, minutes }: { left: number; minutes: number }) {
  const turn = left * 2 * Math.PI * 0.99999; // a full circle would have no start and no end
  return (
    <Round>
      <circle cx="450" cy="450" r="385" fill={FAINT} />
      <path d={`M450 450V65A385 385 0 ${left > 0.5 ? 1 : 0} 0 ${450 - 385 * Math.sin(turn)} ${450 - 385 * Math.cos(turn)}Z`} fill={TAG} />
      {Array.from({ length: minutes }, (_, i) => (
        <path key={i} d={i % 5 ? "M450 48V38" : "M450 48V24"} stroke={MARK} strokeWidth={minutes > 120 ? 2 : 5} transform={`rotate(${(i * 360) / minutes} 450 450)`} />
      ))}
    </Round>
  );
}

function Glow({ left }: { left: number }) {
  const light = useId();
  return (
    <Round>
      <radialGradient id={light}>
        <stop stopColor={MID} />
        <stop offset="0.42" stopColor={TAG} />
        <stop offset="1" stopColor={TAG} stopOpacity="0" />
      </radialGradient>
      <circle className="light" cx="450" cy="450" r={140 + 760 * left} fill={`url(#${light})`} />
    </Round>
  );
}

const Rings = ({ left }: { left: number }) => (
  <Round>
    <circle cx="450" cy="450" r={1000 * left} fill={TAG} />
    {[9, 8, 7, 6, 5, 4, 3, 2, 1].map((ring) => ring < 10 * left && <circle key={ring} cx="450" cy="450" r={ring * 100} fill={ring % 2 ? FAINT : TAG} />)}
  </Round>
);

const PETALS = [
  { turn: 0, length: 1.3, width: 1.25, colour: FAINT },
  { turn: 22.5, length: 1.08, width: 1.05, colour: TAG },
  { turn: 0, length: 0.72, width: 0.8, colour: MID },
];
const Bloom = ({ left }: { left: number }) => (
  <Round>
    {PETALS.map(({ turn, length, width, colour }) =>
      Array.from({ length: 8 }, (_, i) => (
        <path
          key={`${length} ${i}`}
          d="M0 0C-150 -130 -140 -390 0 -435C140 -390 150 -130 0 0Z"
          fill={colour}
          transform={`translate(450 450) rotate(${i * 45 + turn + (1 - left) * 40}) scale(${width * (0.3 + 0.7 * left)} ${length * (0.16 + 0.84 * left)})`}
        />
      )),
    )}
  </Round>
);

const Boat = ({ left }: { left: number }) => (
  <>
    <i className="sun" />
    <svg className="island" viewBox="0 0 310 200" preserveAspectRatio="xMidYMax meet">
      <path d="M0 200C50 118 130 102 190 130C240 140 290 170 310 200Z" fill={MID} />
      <path d="M156 130C162 80 172 50 190 24" />
      <path d="M190 24q-30 -32 -60 4M190 24q-14 -40 -28 -8M190 24q17 -40 34 -4M190 24q31 -20 62 16" />
    </svg>
    <div className="sails" style={vars({ "--done": 1 - left })}>
      <svg viewBox="-150 -340 310 390">
        <path d="M8 -318C96 -230 128 -130 132 -44H8Z" fill={TAG} />
        <path d="M-10 -268C-66 -190 -92 -120 -98 -44H-10Z" fill={MID} />
        <path d="M0 -330V-20" stroke="var(--ink)" strokeWidth="9" strokeLinecap="round" />
        <path d="M-140 -28H150C140 20 104 44 62 44H-62C-104 44 -130 16 -140 -28Z" fill="var(--ink)" />
      </svg>
    </div>
    <div className="water sea">
      <Crest />
    </div>
    <div className="water sea near">
      <Crest className="back" />
    </div>
  </>
);

const Balloon = ({ left }: { left: number }) => (
  <>
    {[0, 1, 2].map((i) => (
      <svg key={i} className="cloud" viewBox="-60 -90 220 110">
        <path d="M0 0c-46 0 -56 -58 -8 -64c6 -56 92 -62 108 -16c50 -18 88 36 50 66c-8 10 -20 14 -34 14z" fill={FAINT} />
      </svg>
    ))}
    <div className="balloon" style={vars({ "--done": 1 - left })}>
      <svg viewBox="-175 -195 350 450">
        <path d="M0 -190C-130 -190 -178 -92 -160 -14C-142 58 -62 96 -42 142H42C62 96 142 58 160 -14C178 -92 130 -190 0 -190Z" fill={TAG} />
        <path d="M0 -190C-62 -170 -74 -60 -58 10C-46 66 -20 100 -16 142H16C20 100 46 66 58 10C74 -60 62 -170 0 -190Z" fill={MARK} opacity="0.55" />
        <path d="M-38 144L-26 186M38 144L26 186" stroke="var(--ink)" strokeWidth="5" />
        <rect x="-34" y="184" width="68" height="46" rx="10" fill="var(--ink)" />
      </svg>
    </div>
    <svg className="hills" viewBox="0 0 1600 200" preserveAspectRatio="none">
      <path d="M0 100C320 0 640 30 940 100S1400 150 1600 80V200H0Z" fill={TAG} />
    </svg>
  </>
);

function Candle({ left }: { left: number }) {
  const height = 40 + 500 * left;
  return (
    <Thing viewBox="-230 -720 460 770">
      <rect x="-95" y={-height} width="190" height={height} rx="16" fill={TAG} />
      <path d={`M-95 ${14 - height}q0 -14 20 -14h150q20 0 20 14v${Math.min(height - 20, 46)}q-16 20 -32 0v-20q-14 -14 -28 0v${Math.min(height - 20, 60)}q-18 18 -34 0v-54z`} fill={MID} />
      <g transform={`translate(0 ${-height})`}>
        <path d="M0 0V-34" stroke="var(--ink)" strokeWidth="8" strokeLinecap="round" />
        {left > 0 && (
          <g className="flame">
            <path d="M0 -24C-52 -52 -34 -104 0 -154C38 -98 50 -52 0 -24Z" fill={MARK} />
            <path d="M0 -26C-24 -42 -16 -68 0 -92C18 -66 24 -42 0 -26Z" fill="var(--pale)" />
          </g>
        )}
      </g>
      <path d="M-190 0H190L150 44H-150Z" fill="var(--ink)" />
    </Thing>
  );
}

function Plant({ left }: { left: number }) {
  const height = 30 + 470 * (1 - left);
  const bend = (y: number) => 18 * Math.sin(y / 130);
  const stem = Array.from({ length: 13 }, (_, i) => `${bend((height * i) / 12)} ${(-height * i) / 12}`).join("L");
  const flower = Math.max(0, (1 - left - 0.82) / 0.18);
  return (
    <Thing viewBox="-210 -620 420 780">
      <g className="sway">
        <path d={`M${stem}`} fill="none" stroke={MARK} strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" />
        {[1, 2, 3, 4, 5, 6, 7].map((leaf) => {
          const size = Math.min(1, (height - leaf * 62) / 110);
          return (
            size > 0 && (
              <path
                key={leaf}
                d="M0 0C40 -62 130 -66 176 -12C124 34 46 40 0 0Z"
                fill={leaf % 3 === 1 ? MID : TAG}
                transform={`translate(${bend(leaf * 62)} ${-leaf * 62}) scale(${leaf % 2 ? -size : size} ${size}) rotate(-24)`}
              />
            )
          );
        })}
        {flower > 0 && (
          <g transform={`translate(${bend(height)} ${-height}) scale(${flower})`}>
            {[0, 60, 120, 180, 240, 300].map((turn) => (
              <path key={turn} d="M0 0C-34 -34 -30 -84 0 -92C30 -84 34 -34 0 0Z" fill={MARK} transform={`rotate(${turn})`} />
            ))}
            <circle r="24" fill="var(--pale)" />
          </g>
        )}
      </g>
      <path d="M-120 0H120L92 150H-92Z" fill="var(--ink)" />
      <rect x="-138" y="-16" width="276" height="44" rx="8" fill="var(--ink)" />
    </Thing>
  );
}

const STONES = [
  { w: 210, h: 62, x: 0 },
  { w: 178, h: 56, x: 14 },
  { w: 196, h: 50, x: -12 },
  { w: 140, h: 50, x: 10 },
  { w: 150, h: 42, x: -8 },
  { w: 102, h: 42, x: 6 },
  { w: 66, h: 38, x: 0 },
];
function Stones({ left }: { left: number }) {
  let top = 0;
  return (
    <Thing viewBox="-290 -680 580 720">
      <ellipse cy="12" rx="285" ry="26" fill={FAINT} />
      {STONES.map(({ w, h, x }, i) => {
        const y = top - h;
        top -= h * 1.84;
        return (
          (1 - left) * STONES.length > i && (
            <g key={i} transform={`translate(${x} ${y})`}>
              <g className="stone">
                <ellipse rx={w} ry={h} fill={[MID, TAG, MARK][i % 3]} />
                <ellipse cx={-w * 0.28} cy={-h * 0.36} rx={w * 0.4} ry={h * 0.2} fill="var(--pale)" opacity="0.35" />
              </g>
            </g>
          )
        );
      })}
    </Thing>
  );
}

const CUP = "M-190 0H190L158 360Q150 410 96 410H-96Q-150 410 -158 360Z";
function Coffee({ left }: { left: number }) {
  const clip = useId();
  return (
    <Thing viewBox="-280 -230 600 700">
      {[-70, 0, 70].map((x, i) => (
        <path
          key={x}
          className="steam"
          d={`M${x} -34q-26 -34 0 -68t0 -68`}
          fill="none"
          stroke={TAG}
          strokeWidth="15"
          strokeLinecap="round"
          opacity={left && 0.3 + 0.6 * left}
          style={{ animationDelay: `${-i * 1.7}s` }}
        />
      ))}
      <path d="M176 90C310 70 310 290 160 276" fill="none" stroke={MID} strokeWidth="34" />
      <clipPath id={clip}>
        <path d={CUP} />
      </clipPath>
      <path d={CUP} fill={FAINT} />
      <rect x="-200" y={34 + (1 - left) * 376} width="400" height="420" fill={MARK} clipPath={`url(#${clip})`} />
      <path d={CUP} fill="none" stroke={MID} strokeWidth="12" strokeLinejoin="round" />
      <ellipse cy="442" rx="270" ry="22" fill="var(--ink)" />
    </Thing>
  );
}

/** `left` is the share of the time that is left, from 0 to 1. */
export function Scene(props: { name: SceneName; left: number; minutes: number; isStill?: boolean }) {
  const { name, left, minutes } = props;
  const draw: Record<SceneName, () => ReactNode> = {
    drain: () => <div className="fill" style={{ height: `${left * 100}%` }} />,
    tide: () => <Tide left={left} />,
    sundown: () => <Sundown left={left} />,
    moon: () => <Moon left={left} />,
    disk: () => <Disk left={left} minutes={minutes} />,
    glow: () => <Glow left={left} />,
    rings: () => <Rings left={left} />,
    bloom: () => <Bloom left={left} />,
    boat: () => <Boat left={left} />,
    balloon: () => <Balloon left={left} />,
    candle: () => <Candle left={left} />,
    plant: () => <Plant left={left} />,
    stones: () => <Stones left={left} />,
    coffee: () => <Coffee left={left} />,
  };
  return (
    <div className={`scene ${name}-scene ${props.isStill ? "still" : ""}`} aria-hidden="true">
      {draw[name]()}
    </div>
  );
}

/** How much room the picture needs beside the digits. */
export const clockRoom = (name: SceneName) => {
  if (name === "boat") return "room-below";
  return ["balloon", "candle", "plant", "stones", "coffee"].includes(name) && "room-beside";
};
