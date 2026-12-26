/** Browser preferences the stage follows, read without tearing hydration. */

import { useSyncExternalStore } from "react";

const MOTION = "(prefers-reduced-motion: reduce)";
const MUTED = "typefeud.muted.v1";
const listeners = new Set<() => void>();

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (changed) => {
      const query = window.matchMedia(MOTION);
      query.addEventListener("change", changed);
      return () => query.removeEventListener("change", changed);
    },
    () => window.matchMedia(MOTION).matches,
    () => false,
  );
}

let muted: boolean | null = null;

function readMuted(): boolean {
  if (muted === null) {
    try {
      muted = window.localStorage.getItem(MUTED) === "1";
    } catch {
      muted = false;
    }
  }
  return muted;
}

export function useMuted(): [boolean, () => void] {
  const value = useSyncExternalStore(
    (changed) => {
      listeners.add(changed);
      return () => listeners.delete(changed);
    },
    readMuted,
    () => false,
  );
  const toggle = () => {
    muted = !readMuted();
    try {
      window.localStorage.setItem(MUTED, muted ? "1" : "0");
    } catch {
      // Storage is best-effort; the choice still holds for this page.
    }
    listeners.forEach((changed) => changed());
  };
  return [value, toggle];
}
