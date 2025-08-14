"use client";

import { useTheme } from "./ThemeProvider";

export function ThemeToggle(): JSX.Element {
  const { theme, toggle } = useTheme();
  return (
    <button
      aria-label="Toggle dark mode"
      className="focus-ring rounded-md border border-slate-700/50 bg-slate-800/60 px-3 py-1 text-sm hover:bg-slate-700/60 transition-colors"
      onClick={toggle}
    >
      {theme === "dark" ? "Dark" : "Light"}
    </button>
  );
}


// cleanup stray re-export


