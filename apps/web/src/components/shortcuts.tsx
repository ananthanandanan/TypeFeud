"use client";

/** Keys that work outside the typing panel, and how they are drawn. SPEC §6.7. */

import { useEffect, useEffectEvent, useState } from "react";
import { DIFFICULTIES } from "@/match/ghost";
import { useDifficulty } from "@/stage/preferences";

/** Letters are matched in lower case. Held modifiers belong to the browser. */
export function useKey(key: string, run: () => void, enabled = true): void {
  const fire = useEffectEvent(run);
  useEffect(() => {
    if (!enabled) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      if (event.target instanceof HTMLElement && event.target.matches("input, textarea")) return;
      if (event.key.toLowerCase() !== key) return;
      event.preventDefault();
      fire();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [key, enabled]);
}

export function Keycap({ children }: { children: string }) {
  return (
    <kbd className="border-2 border-current px-1.5 py-0.5 font-mono text-[0.7em] leading-none font-extrabold">
      {children}
    </kbd>
  );
}

/** Keep focus on the page: the next key belongs to the game. */
const keepFocus = (event: React.MouseEvent) => event.preventDefault();

export function DifficultyPicker({ enabled = true }: { enabled?: boolean }) {
  const [difficulty, setDifficulty] = useDifficulty();
  useKey("1", () => setDifficulty(DIFFICULTIES[0]), enabled);
  useKey("2", () => setDifficulty(DIFFICULTIES[1]), enabled);
  useKey("3", () => setDifficulty(DIFFICULTIES[2]), enabled);

  return (
    <div
      role="group"
      aria-label="Difficulty"
      className="font-display bg-ground flex text-[clamp(0.75rem,1.1vw,0.9rem)]"
    >
      {DIFFICULTIES.map((level, i) => (
        <button
          key={level}
          type="button"
          aria-pressed={level === difficulty}
          onMouseDown={keepFocus}
          onClick={() => setDifficulty(level)}
          className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 px-2 py-3 whitespace-nowrap focus-visible:outline-4 focus-visible:outline-white ${level === difficulty ? "bg-text text-ground" : "text-pending hover:text-text"}`}
        >
          <Keycap>{String(i + 1)}</Keycap>
          {level.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

/** Twice to restart: one stray Esc must not cost a match. */
export function RestartButton({ onRestart }: { onRestart: () => void }) {
  const [asked, setAsked] = useState(false);
  const press = () => {
    if (asked) onRestart();
    setAsked(!asked);
  };
  useKey("escape", press);
  useEffect(() => {
    if (!asked) return;
    const id = window.setTimeout(() => setAsked(false), 2_000);
    return () => window.clearTimeout(id);
  }, [asked]);

  return (
    <button
      type="button"
      onMouseDown={keepFocus}
      onClick={press}
      className={`font-display flex cursor-pointer items-center gap-2 px-3 text-sm focus-visible:outline-4 focus-visible:outline-white ${asked ? "bg-momentum text-ground" : "bg-ground"}`}
    >
      <Keycap>ESC</Keycap>
      {asked ? "AGAIN TO RESTART" : "RESTART"}
    </button>
  );
}
