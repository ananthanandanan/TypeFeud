"use client";

import type { MatchOutcome } from "@typefeud/game";
import { useEffect, useRef, useState } from "react";
import { FIGHTER_NAME } from "@/components/match-hud";
import { DifficultyPicker, Keycap, useKey } from "@/components/shortcuts";
import { resultStats, type PlayerMatchStats } from "@/match/stats";

/** The morning after. SPEC §6.6: the rematch is the obvious next thing. */
export function MatchEnd({
  outcome,
  playerStats,
  onRematch,
}: {
  outcome: MatchOutcome;
  playerStats: PlayerMatchStats;
  onRematch: () => void;
}) {
  const stats = resultStats(playerStats);
  const rematch = useRef<HTMLButtonElement>(null);
  const { winner } = outcome;
  // Whoever lost is the one who texts first.
  const sender = winner === 0 ? "bg-opponent" : "bg-you";

  // A match can end mid-word. Let the hands stop before keys mean something else.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => {
      setSettled(true);
      rematch.current?.focus({ preventScroll: true });
    }, 700);
    return () => window.clearTimeout(id);
  }, []);
  useKey("r", onRematch, settled);

  return (
    <section
      aria-labelledby="match-verdict"
      className="bg-ground absolute top-1/2 right-[4%] w-[min(92%,27rem)] -translate-y-1/2 p-6 sm:p-9"
    >
      <h1
        id="match-verdict"
        className={`font-display text-[clamp(2rem,4.2vw,3.5rem)] leading-none ${winner === 0 ? "text-you" : winner === 1 ? "text-opponent" : ""}`}
      >
        {winner === null ? "DRAW" : `${FIGHTER_NAME[winner]} WINS`}
      </h1>
      <dl className="mt-6">
        <Stat label="WPM" value={stats.wpm} />
        <Stat label="ACCURACY" value={`${stats.accuracy}%`} />
        <Stat label="BIGGEST HIT" value={stats.biggestHit?.damage ?? 0} />
      </dl>
      <p className={`${sender} text-ground mt-6 px-5 py-4 text-xl font-bold`}>u hungry?</p>
      <div className="border-edge mt-6 border-2">
        <DifficultyPicker enabled={settled} />
      </div>
      <button
        ref={rematch}
        type="button"
        onClick={onRematch}
        className="font-display bg-momentum text-ground mt-3 flex w-full cursor-pointer items-center justify-center gap-3 py-5 text-3xl hover:bg-white focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-white"
      >
        <Keycap>R</Keycap>
        REMATCH
      </button>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="border-edge flex items-baseline justify-between border-b-2 py-2.5">
      <dt className="text-pending text-base font-bold">{label}</dt>
      <dd className="font-display text-2xl tabular-nums">{value}</dd>
    </div>
  );
}
