import { useSyncExternalStore } from "react";

/** Follows the system until the user picks a theme. index.html applies the saved choice before the first paint. */

export type Theme = "light" | "dark";

const STORAGE_KEY = "stint-theme";
const CHANGE = "stint-theme-change";
const systemDark = matchMedia("(prefers-color-scheme: dark)");

function subscribe(onChange: () => void) {
  addEventListener(CHANGE, onChange);
  systemDark.addEventListener("change", onChange);
  return () => {
    removeEventListener(CHANGE, onChange);
    systemDark.removeEventListener("change", onChange);
  };
}

const getTheme = () => (document.documentElement.dataset.theme ?? (systemDark.matches ? "dark" : "light")) as Theme;

export const useTheme = () => useSyncExternalStore(subscribe, getTheme);

export function ThemeButton({ className }: { className?: string }) {
  const next = useTheme() === "dark" ? "light" : "dark";
  const handleClick = () => {
    document.documentElement.dataset.theme = next;
    localStorage.setItem(STORAGE_KEY, next);
    dispatchEvent(new Event(CHANGE));
  };
  return (
    <button type="button" className={className} onClick={handleClick}>
      {next === "dark" ? "Dark mode" : "Light mode"}
    </button>
  );
}
