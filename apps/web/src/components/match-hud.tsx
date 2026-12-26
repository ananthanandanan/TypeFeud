"use client";

/**
 * Health, momentum and the clock, over the top of the stage. SPEC §6.1.
 *
 * You are always on the left and always blue, so the two players are told
 * apart by position as well as hue (SPEC §6.7).
 *
 * The countdown is a render, not a tick. It reads the clock every 100ms and
 * paints a number; `tickRound` is what ends a round.
 */

import {
  MOMENTUM_CHARGES_FOR_SPECIAL,
  type LineOutcome,
  type PlayerSlot,
  type RoundName,
  type RoundState,
} from "@typefeud/game";
import { useEffect, useState } from "react";
import { CONTACT_MS } from "@/stage/timing";

export const FIGHTER_NAME = ["MO", "DEE"] as const;

const ROUND_TITLE: Record<RoundName, string> = {
  trigger: "THE TRIGGER",
  debate: "THE DEBATE",
  roast: "THE ROAST",
  fight: "THE FIGHT",
};

export function MatchHud({
  round,
  startedAt,
  outcomes,
  live,
}: {
  round: RoundState;
  /** performance.now() when this round began, or null before it has */
  startedAt: number | null;
  /** each player's last landed line, for the beat after it lands */
  outcomes: readonly [LineOutcome | null, LineOutcome | null];
  /** false between rounds, when there is no clock and no Special to offer */
  live: boolean;
}) {
  // Round 3 opens above the base pool (SPEC §2.7), so the bar scales to fit.
  const max = Math.max(round.players[0].hp, round.players[1].hp, 100);

  return (
    <>
      <div className="absolute inset-x-0 top-0 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 p-3 sm:gap-5 sm:px-8 sm:py-5">
        <Fighter round={round} slot={0} max={max} hitBy={outcomes[1]} live={live} />
        <div className="bg-ground flex min-w-28 flex-col items-center px-3 py-2 sm:min-w-56 sm:px-5">
          <span className="font-display text-[clamp(0.7rem,1.4vw,1.1rem)] whitespace-nowrap">
            {ROUND_TITLE[round.round]}
          </span>
          {/* Keeps its height between rounds, so the bar never jumps. */}
          <span className="font-display flex h-9 items-center text-[clamp(1.5rem,2.8vw,2.25rem)] leading-none tabular-nums">
            {live ? <RoundClock round={round} startedAt={startedAt} /> : null}
          </span>
        </div>
        <Fighter round={round} slot={1} max={max} hitBy={outcomes[0]} live={live} />
      </div>
      <Damage outcome={outcomes[0]} from={0} />
      <Damage outcome={outcomes[1]} from={1} />
    </>
  );
}

function Fighter({
  round,
  slot,
  max,
  hitBy,
  live,
}: {
  round: RoundState;
  slot: PlayerSlot;
  max: number;
  hitBy: LineOutcome | null;
  live: boolean;
}) {
  const { hp, momentum, specialArmed } = round.players[slot];
  const mirrored = slot === 1;
  const ready = momentum >= MOMENTUM_CHARGES_FOR_SPECIAL;
  const name = FIGHTER_NAME[slot];

  return (
    <div className="flex flex-col gap-1.5">
      <div
        role="meter"
        aria-label={`${name} health`}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={hp}
        className={`bg-ground border-ground flex h-8 border-4 sm:h-11 ${mirrored ? "" : "justify-end"}`}
      >
        <div
          className={`${mirrored ? "bg-opponent" : "bg-you"} transition-[width] duration-200 ease-out`}
          // The bar waits for the blow to arrive on stage.
          style={{ width: `${(hp / max) * 100}%`, transitionDelay: `${hitBy ? CONTACT_MS[hitBy.tier] : 0}ms` }}
        />
      </div>
      <div className={`flex items-center gap-2 ${mirrored ? "flex-row-reverse" : ""}`}>
        <span
          className={`font-display bg-ground px-3 py-1 text-[clamp(0.8rem,1.5vw,1.2rem)] leading-tight ${mirrored ? "text-opponent" : "text-you"}`}
        >
          {name} <span className="text-text tabular-nums">{Math.round(hp)}</span>
        </span>
        <div
          role="meter"
          aria-label={`${name} momentum`}
          aria-valuemin={0}
          aria-valuemax={MOMENTUM_CHARGES_FOR_SPECIAL}
          aria-valuenow={momentum}
          className="bg-ground flex gap-1 p-1"
        >
          {Array.from({ length: MOMENTUM_CHARGES_FOR_SPECIAL }, (_pip, i) => (
            <span key={i} className={`h-2.5 w-4 sm:w-8 ${i < momentum ? "bg-momentum" : "bg-edge"}`} />
          ))}
        </div>
        {live && (ready || specialArmed) ? (
          <span className="font-display bg-momentum text-ground px-2 py-1 text-[clamp(0.7rem,1.2vw,1rem)] leading-tight whitespace-nowrap">
            {specialArmed ? "×1.8" : mirrored ? "READY" : "TAB"}
          </span>
        ) : null}
      </div>
    </div>
  );
}

/** Beside whoever was hit, timed to the hit, and never near the typing panel. */
function Damage({ outcome, from }: { outcome: LineOutcome | null; from: PlayerSlot }) {
  // The next deal clears the outcome about when a haymaker connects, so hold
  // on to it here and let the animation decide when it leaves.
  const [shown, setShown] = useState({ outcome, hit: 0 });
  if (outcome && outcome !== shown.outcome) setShown({ outcome, hit: shown.hit + 1 });
  if (!shown.outcome) return null;
  return (
    <span
      key={shown.hit}
      className={`font-display animate-hit text-momentum pointer-events-none absolute top-[34%] text-[clamp(2.5rem,7vw,6rem)] leading-none tabular-nums [text-shadow:0.06em_0.06em_0_var(--ground)] ${from === 0 ? "right-[4%]" : "left-[4%]"}`}
      style={{ animationDelay: `${CONTACT_MS[shown.outcome.tier]}ms` }}
    >
      −{shown.outcome.damage}
    </span>
  );
}

/** Derived from the deadline, so it cannot drift from the one that counts. */
function RoundClock({ round, startedAt }: { round: RoundState; startedAt: number | null }) {
  const [remaining, setRemaining] = useState(round.endsAt);

  useEffect(() => {
    if (startedAt === null || round.status === "over") return;
    const paint = () => setRemaining(Math.max(0, round.endsAt - (performance.now() - startedAt)));
    paint();
    const id = window.setInterval(paint, 100);
    return () => window.clearInterval(id);
  }, [round.endsAt, round.status, startedAt]);

  const left = round.status === "over" ? 0 : remaining;
  const seconds = Math.ceil(left / 1000);
  const label =
    seconds >= 10 ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}` : (left / 1000).toFixed(1);
  return <span className={seconds <= 5 ? "text-error" : "text-momentum"}>{label}</span>;
}
