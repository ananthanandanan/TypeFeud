"use client";

/**
 * Ten seconds while the set changes behind it: who took the round, and one
 * taunt to throw. SPEC §2.1, §2.9.
 */

import type { Taunt } from "@typefeud/content";
import {
  BACKSPACE,
  INTERMISSION_DURATION_MS,
  roundResult,
  startingHp,
  type RoundResult,
  type RoundState,
} from "@typefeud/game";
import { useEffect, useState } from "react";
import { FIGHTER_NAME } from "@/components/match-hud";
import { Panel } from "@/components/typing-panel";
import { eraseCount, eraseUnit } from "@/match/erase";
import { applyTauntKey, emptyTauntProgress } from "@/match/taunt";
import type { SentTaunt } from "@/match/machine";

export function RoundVerdict({ round, results }: { round: RoundState; results: RoundResult[] }) {
  const result = roundResult(round);
  if (!result) return null;
  const carry =
    result.winner === null ? 0 : startingHp("fight", results, result.winner) - startingHp("fight", [], result.winner);

  return (
    <div className="font-display bg-ground animate-damage absolute top-[36%] left-1/2 -translate-x-1/2 px-8 py-4 text-center whitespace-nowrap">
      <p
        className={`text-[clamp(1.25rem,3.2vw,2.75rem)] leading-tight ${result.winner === 0 ? "text-you" : result.winner === 1 ? "text-opponent" : ""}`}
      >
        {result.winner === null ? "DRAW" : `${FIGHTER_NAME[result.winner]} TAKES IT`}
      </p>
      {/* The only place a player learns why the fight opens above 100. */}
      {carry > 0 ? <p className="text-[clamp(0.8rem,1.5vw,1.2rem)]">+{carry} HP IN THE FIGHT</p> : null}
    </div>
  );
}

export function SentBubble({ taunt }: { taunt: SentTaunt }) {
  return (
    <p
      aria-live="polite"
      className="bg-you text-ground animate-damage absolute bottom-[10%] left-1/2 max-w-[80%] -translate-x-1/2 px-6 py-4 text-[clamp(1rem,1.8vw,1.5rem)] font-bold"
    >
      {taunt.text}
    </p>
  );
}

export function TauntPanel({
  options,
  sent,
  onSend,
}: {
  options: Taunt[];
  sent: SentTaunt | null;
  onSend: (taunt: Taunt) => void;
}) {
  const [progress, setProgress] = useState(emptyTauntProgress);

  useEffect(() => {
    if (sent) return;
    const onKey = (event: KeyboardEvent) => {
      const unit = eraseUnit(event);
      if (unit) {
        const chosen = progress.selected === null ? undefined : options[progress.selected];
        if (!chosen) return;
        event.preventDefault();
        let next = progress;
        for (let left = eraseCount(unit, chosen.text, progress.typed.length); left > 0; left--) {
          next = applyTauntKey(options, next, BACKSPACE).progress;
        }
        setProgress(next);
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target instanceof HTMLElement && event.target.matches("input, textarea, button")) return;
      const key = event.key === "Backspace" ? BACKSPACE : event.key;
      const result = applyTauntKey(options, progress, key);
      if (result.progress === progress) return;
      event.preventDefault();
      setProgress(result.progress);
      if (result.sent) onSend(result.sent);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onSend, options, progress, sent]);

  return (
    <Panel>
      <div className="font-display mb-3 flex items-baseline justify-between text-[clamp(0.9rem,1.6vw,1.3rem)]">
        <span>TAUNT</span>
        <Countdown />
      </div>
      <div className="flex flex-col gap-3 text-[clamp(1rem,1.9vw,1.6rem)] leading-normal font-medium">
        {options.map((option, optionIndex) => {
          const selected = progress.selected === optionIndex;
          const dimmed = sent ? sent.id !== option.id : progress.selected !== null && !selected;
          return (
            <p key={option.id} className={dimmed ? "opacity-30" : ""}>
              {[...option.text].map((character, index) => {
                const typed = selected && index < progress.typed.length;
                const wrong = typed && progress.wrongIndices.includes(index);
                const next = index === (selected ? progress.typed.length : 0) && !dimmed && !sent;
                return (
                  <span
                    key={index}
                    className={
                      wrong
                        ? "text-error underline"
                        : typed
                          ? "text-you"
                          : next
                            ? "text-momentum underline underline-offset-4"
                            : ""
                    }
                  >
                    {typed ? progress.typed[index] : character}
                  </span>
                );
              })}
            </p>
          );
        })}
      </div>
    </Panel>
  );
}

/** Counted from mount, which is exactly when the intermission begins. */
function Countdown() {
  const [remaining, setRemaining] = useState(INTERMISSION_DURATION_MS);
  useEffect(() => {
    const startedAt = performance.now();
    const id = window.setInterval(
      () => setRemaining(Math.max(0, INTERMISSION_DURATION_MS - (performance.now() - startedAt))),
      100,
    );
    return () => window.clearInterval(id);
  }, []);
  return <span className="text-momentum tabular-nums">{Math.ceil(remaining / 1000)}</span>;
}
