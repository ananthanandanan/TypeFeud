/** What the player has chosen, here or in the OS, read without tearing hydration. */

import { useSyncExternalStore } from "react";
import { DIFFICULTIES, type Difficulty } from "@/match/ghost";

const MOTION = "(prefers-reduced-motion: reduce)";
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

/** One remembered choice. Storage is best-effort; the page keeps its own copy. */
function stored(key: string, fallback: string) {
  let value: string | null = null;
  const read = () => {
    if (value === null) {
      try {
        value = window.localStorage.getItem(key) ?? fallback;
      } catch {
        value = fallback;
      }
    }
    return value;
  };
  const write = (next: string) => {
    value = next;
    try {
      window.localStorage.setItem(key, next);
    } catch {
      // The choice still holds for this page.
    }
    listeners.forEach((changed) => changed());
  };
  const subscribe = (changed: () => void) => {
    listeners.add(changed);
    return () => listeners.delete(changed);
  };
  return { read, write, subscribe, fallback: () => fallback };
}

const muted = stored("typefeud.muted.v1", "0");
const difficulty = stored("typefeud.difficulty.v1", "normal");

export function useMuted(): [boolean, () => void] {
  const value = useSyncExternalStore(muted.subscribe, muted.read, muted.fallback) === "1";
  return [value, () => muted.write(value ? "0" : "1")];
}

export function useDifficulty(): [Difficulty, (next: Difficulty) => void] {
  const value = useSyncExternalStore(difficulty.subscribe, difficulty.read, difficulty.fallback);
  return [DIFFICULTIES.find((level) => level === value) ?? "normal", difficulty.write];
}
