"use client";

/**
 * The whole screen: the stage above, the words below. SPEC §2.1, §6.1.
 *
 * All match state lives in `useMatch`. The stage canvas stays mounted from the
 * title to the ending, so every change of scene is one continuous place.
 */

import { tauntsFor } from "@typefeud/content";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { DevFlags } from "@/dev/flags";
import { TuningPanel } from "@/dev/tuning";
import { RoundVerdict, SentBubble, TauntPanel } from "@/components/intermission";
import { MatchEnd } from "@/components/match-end";
import { MatchHud } from "@/components/match-hud";
import { RestartButton } from "@/components/shortcuts";
import { StageCanvas } from "@/components/stage-canvas";
import { TitleScreen } from "@/components/title-screen";
import { TypingPanel } from "@/components/typing-panel";
import type { MatchState } from "@/match/machine";
import { useMatch } from "@/match/use-match";
import { stageView, titleView, type FinalAct } from "@/stage/cues";
import { useDifficulty, useMuted } from "@/stage/preferences";
import { CONTACT_MS, KNOCKOUT_MS, TIME_UP_MS } from "@/stage/timing";

const TAUNT_OPTIONS = tauntsFor("group_chat").slice(0, 3);

export function MatchStage({ flags }: { flags: DevFlags }) {
  const [started, setStarted] = useState(!flags.title);
  const start = useCallback(() => setStarted(true), []);
  const [difficulty] = useDifficulty();
  const controller = useMatch(flags, started, difficulty);
  const match = controller?.match ?? null;
  const act = useFinalAct(match);
  const view = useMemo(() => (match ? stageView(match, act) : titleView), [match, act]);
  const playing = match?.phase === "round" || match?.phase === "intermission";

  return (
    <main className="flex h-dvh min-h-[36rem] flex-col overflow-hidden">
      <TuningPanel />
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <StageCanvas view={view} />
        {started ? null : <TitleScreen onStart={start} />}
        {match && (playing || (match.phase === "results" && (act === "blow" || act === "time"))) ? (
          <MatchHud
            round={match.round}
            startedAt={match.roundStartedAt}
            outcomes={match.lineOutcome}
            live={match.phase === "round"}
          />
        ) : null}
        {match?.phase === "intermission" ? <RoundVerdict round={match.round} results={match.results} /> : null}
        {match?.phase === "intermission" && match.taunts[0] ? <SentBubble taunt={match.taunts[0]} /> : null}
        {match?.phase === "results" && (act === "knockout" || act === "time") ? (
          <p
            className={`font-display animate-damage pointer-events-none absolute inset-x-0 text-center leading-none [text-shadow:0.05em_0.05em_0_var(--ground)] ${act === "knockout" ? "text-error bottom-[6%] text-[clamp(5rem,19vw,17rem)]" : "text-momentum top-[36%] text-[clamp(4rem,12vw,10rem)]"}`}
          >
            {act === "knockout" ? "K.O." : "TIME"}
          </p>
        ) : null}
        {match?.outcome && act === "ending" ? (
          <MatchEnd outcome={match.outcome} playerStats={controller!.stats} onRematch={controller!.restart} />
        ) : null}
        <div className="absolute bottom-3 left-3 flex gap-2">
          <MuteButton />
          {playing ? <RestartButton onRestart={controller!.restart} /> : null}
        </div>
      </div>
      {match?.phase === "round" ? (
        <TypingPanel
          key={match.generation[0]}
          round={match.round}
          outcome={match.lineOutcome[0]}
          lastKeyAt={match.lastKeyAt[0]}
        />
      ) : null}
      {match?.phase === "intermission" ? (
        <TauntPanel options={TAUNT_OPTIONS} sent={match.taunts[0]} onSend={controller!.sendTaunt} />
      ) : null}
    </main>
  );
}

/** Lets the last blow arrive before the knockout, and the knockout before the ending. */
function useFinalAct(match: MatchState | null): FinalAct {
  const over = match?.phase === "results";
  const knockedOut = over && match.outcome?.winner != null && match.round.players.some(({ hp }) => hp <= 0);
  const contact = match
    ? Math.max(0, ...match.lineOutcome.map((outcome) => (outcome ? CONTACT_MS[outcome.tier] : 0)))
    : 0;
  const [passed, setPassed] = useState<0 | 1 | 2>(0);

  useEffect(() => {
    if (!over) return;
    const first = knockedOut ? contact + 60 : TIME_UP_MS;
    const timers = [
      window.setTimeout(() => setPassed(1), first),
      window.setTimeout(() => setPassed(2), knockedOut ? first + KNOCKOUT_MS : first),
    ];
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      setPassed(0);
    };
  }, [over, knockedOut, contact]);

  if (passed === 2 || (passed === 1 && !knockedOut)) return "ending";
  if (passed === 1) return "knockout";
  return knockedOut ? "blow" : "time";
}

function MuteButton() {
  const [muted, toggle] = useMuted();
  return (
    <button
      type="button"
      aria-label="Sound"
      aria-pressed={!muted}
      // Keep focus on the page: the next key belongs to the fight.
      onMouseDown={(event) => event.preventDefault()}
      onClick={toggle}
      className="bg-ground cursor-pointer p-2.5 focus-visible:outline-4 focus-visible:outline-white"
    >
      <svg
        viewBox="0 0 24 24"
        className="h-6 w-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        aria-hidden="true"
      >
        <path d="M3 9v6h4l6 5V4L7 9z" fill="currentColor" />
        <path d={muted ? "M17 9l5 6M22 9l-5 6" : "M17 8c2 2 2 6 0 8M20 5c4 4 4 10 0 14"} />
      </svg>
    </button>
  );
}
