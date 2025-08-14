"use client";

import { RefObject, useEffect } from "react";

export type KeyboardHandlers = {
  onTogglePlay?: () => void;
  onVolumeDelta?: (delta: number) => void; // 0..1
  onSeekDelta?: (seconds: number) => void;
  onToggleMute?: () => void;
  onToggleSolo?: () => void;
  onToggleDark?: () => void;
};

export function useKeyboardShortcuts(handlers: KeyboardHandlers, targetRef?: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const handle = (e: KeyboardEvent): void => {
      const target = e.target as HTMLElement | null;
      const isInput = target !== null && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.getAttribute("role") === "textbox");
      if (isInput) return;

      if (targetRef !== undefined && targetRef.current !== null) {
        const active = document.activeElement;
        const inScope = active === targetRef.current || (active !== null && targetRef.current.contains(active));
        if (!inScope) return;
      }

      if (e.code === "Space") {
        e.preventDefault();
        handlers.onTogglePlay?.();
      } else if (e.code === "ArrowUp") {
        e.preventDefault();
        handlers.onVolumeDelta?.(0.05);
      } else if (e.code === "ArrowDown") {
        e.preventDefault();
        handlers.onVolumeDelta?.(-0.05);
      } else if (e.code === "ArrowLeft") {
        e.preventDefault();
        handlers.onSeekDelta?.(-5);
      } else if (e.code === "ArrowRight") {
        e.preventDefault();
        handlers.onSeekDelta?.(5);
      } else if (e.key.toLowerCase() === "m") {
        handlers.onToggleMute?.();
      } else if (e.key.toLowerCase() === "s") {
        handlers.onToggleSolo?.();
      } else if (e.key.toLowerCase() === "d") {
        handlers.onToggleDark?.();
      }
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [handlers, targetRef]);
}
// cleanup stray re-exports


