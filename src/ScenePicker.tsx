import { useEffect, useRef } from "react";

import { SCENES, Scene, SceneName, saveScene, useScene } from "./scenes";

/** Every way to show the time, as small pictures. The choice shows behind the window at once. */
export function ScenePicker({ left, minutes, onClose }: { left: number; minutes: number; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const chosen = useScene();
  useEffect(() => ref.current!.showModal(), []);
  return (
    <dialog
      ref={ref}
      className="scene-picker"
      aria-label="Timer style"
      onClose={onClose}
      onClick={(event) => event.target === event.currentTarget && ref.current!.close()}
      onKeyDown={(event) => event.stopPropagation()} // or Space pauses the timer, and Escape also leaves full screen
    >
      <div>
        <div className="head">
          <h2>Timer style</h2>
          <button className="ghost" onClick={() => ref.current!.close()}>
            Close
          </button>
        </div>
        <ul>
          {(Object.keys(SCENES) as SceneName[]).map((name) => (
            <li key={name}>
              <button aria-pressed={name === chosen} onClick={() => saveScene(name)}>
                <span className="view">
                  <Scene name={name} left={left} minutes={minutes} isStill={name !== chosen} />
                </span>
                {SCENES[name]}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  );
}
