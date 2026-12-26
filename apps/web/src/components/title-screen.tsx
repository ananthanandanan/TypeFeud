"use client";

/** The way in is the game itself: type the word. It also unlocks audio. */

import { useEffect, useState } from "react";
import { DifficultyPicker } from "@/components/shortcuts";

const WORD = "FIGHT";

export function TitleScreen({ onStart }: { onStart: () => void }) {
  const [typed, setTyped] = useState(0);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target instanceof HTMLElement && event.target.matches("input, textarea")) return;
      if (event.key.toUpperCase() !== WORD[typed]) return;
      event.preventDefault();
      if (typed + 1 === WORD.length) onStart();
      else setTyped(typed + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onStart, typed]);

  return (
    <>
      <h1 className="font-display pointer-events-none absolute inset-x-0 top-[5%] text-center text-[clamp(2.75rem,9vw,8rem)] leading-none [text-shadow:0.06em_0.06em_0_var(--ground)]">
        TYPEFEUD
      </h1>
      <div className="absolute bottom-[4%] left-1/2 flex -translate-x-1/2 flex-col gap-2">
        <button
          type="button"
          onClick={onStart}
          className="font-display bg-ground cursor-pointer px-8 py-4 text-[clamp(1rem,2vw,1.5rem)] whitespace-nowrap focus-visible:outline-4 focus-visible:outline-white"
        >
          TYPE{" "}
          <span aria-label={WORD} className="text-momentum">
            {[...WORD].map((letter, i) => (
              <span key={i} aria-hidden="true" className={i < typed ? "text-you underline" : ""}>
                {letter}
              </span>
            ))}
          </span>{" "}
          TO START
        </button>
        <DifficultyPicker />
      </div>
    </>
  );
}
