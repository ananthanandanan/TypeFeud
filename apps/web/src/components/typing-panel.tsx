"use client";

/**
 * The bottom of the screen: three lines to choose from, then the one you chose.
 * SPEC §2.3, §6.2.
 *
 * It is opaque, below the stage, and the same height either way, so nothing on
 * stage can cover the text and locking in never moves the page.
 */

import {
  activeLine,
  computeDamage,
  uncorrectedErrors,
  wpm,
  type Line,
  type LineOutcome,
  type RoundState,
} from "@typefeud/game";
import { useEffect, useState, type ReactNode } from "react";
import { useTuning } from "@/dev/tuning";
import { TypingSurface } from "@/components/typing-surface";

const TIER_LABEL: Record<Line["tier"], string> = { jab: "JAB", combo: "COMBO", haymaker: "HAYMAKER" };

export function Panel({ children }: { children: ReactNode }) {
  return (
    <section className="bg-ground border-edge relative z-10 min-h-[17rem] shrink-0 border-t-4 px-4 py-5 sm:px-8">
      {children}
    </section>
  );
}

export function TypingPanel({
  round,
  outcome,
  lastKeyAt,
}: {
  round: RoundState;
  outcome: LineOutcome | null;
  lastKeyAt: number;
}) {
  const { tuning } = useTuning();
  const you = round.players[0];
  const line = activeLine(you);

  if (round.round === "trigger") {
    return (
      <Panel>
        {line && you.progress ? (
          <TypingSurface text={line.text} progress={you.progress} />
        ) : (
          <p className="font-display text-[clamp(2.5rem,6vw,4.5rem)] leading-tight">{you.options[0].text}</p>
        )}
      </Panel>
    );
  }

  if (!line || !you.progress) {
    return (
      <Panel>
        <div className="grid grid-cols-[3fr_4fr_6fr] gap-4 sm:gap-7">
          {you.options.map((option, slot) => (
            // Two slots can hold one line when a tier runs dry, so slot is in the key.
            <div key={`${slot}-${option.id}`}>
              <div className="font-display border-you flex items-baseline justify-between border-b-4 pb-1.5 text-[clamp(0.75rem,1.6vw,1.3rem)]">
                <span>{TIER_LABEL[option.tier]}</span>
                <span className="text-momentum tabular-nums">{tuning.tierBaseDamage[option.tier]}</span>
              </div>
              <p className="mt-3 text-[clamp(0.85rem,1.55vw,1.35rem)] leading-normal font-medium">
                <span className="text-momentum font-extrabold underline underline-offset-4">{option.text[0]}</span>
                {option.text.slice(1)}
              </p>
            </div>
          ))}
        </div>
      </Panel>
    );
  }

  return (
    <Panel>
      <div className="font-display mb-3 flex items-baseline justify-between text-[clamp(0.9rem,1.6vw,1.3rem)]">
        <span>{TIER_LABEL[line.tier]}</span>
        <span className="text-momentum tabular-nums">
          {outcome ? outcome.damage : <LiveDamage round={round} line={line} lastKeyAt={lastKeyAt} />}
        </span>
      </div>
      <TypingSurface text={line.text} progress={you.progress} />
    </Panel>
  );
}

/** What the line is worth right now. It has to move between keys too: 10Hz. */
function LiveDamage({ round, line, lastKeyAt }: { round: RoundState; line: Line; lastKeyAt: number }) {
  const { tuning } = useTuning();
  const { progress, specialArmed } = round.players[0];
  const startedAt = progress?.startedAt ?? lastKeyAt;
  const [now, setNow] = useState(lastKeyAt);

  useEffect(() => {
    // Mounted by the first key of a line, so this moment is that key's time.
    const offset = performance.now() - startedAt;
    const id = window.setInterval(() => setNow(performance.now() - offset), 100);
    return () => window.clearInterval(id);
  }, [startedAt]);

  if (!progress) return null;
  const { damage } = computeDamage(
    {
      tier: line.tier,
      uncorrectedErrors: uncorrectedErrors(progress),
      lineWpm: wpm(progress.charIndex, Math.max(now, lastKeyAt) - startedAt),
      special: specialArmed,
    },
    tuning,
  );
  return Math.round(damage);
}
