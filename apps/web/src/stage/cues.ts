/**
 * Match state in, stage cues out. SPEC §4.3: animation events are never sent,
 * they are derived from progress crossing thresholds, so a live opponent will
 * drive this exactly as the ghost does.
 *
 * Pure: two views in, a list of cues out. No clock, no DOM, no Three.js.
 */

import { activeLine, type LineOutcome, type PlayerSlot, type RoundState, type Tier } from "@typefeud/game";
import type { MatchState } from "@/match/machine";

export type Scene = "title" | "arena" | "debate" | "roast" | "fight" | "knockout" | "ending";

export interface FighterView {
  hp: number;
  maxHp: number;
  /** null until a line is locked in */
  text: string | null;
  typed: number;
  wrong: readonly number[];
  /** bumped by every deal, so a repeated line still reads as a new one */
  generation: number;
  outcome: LineOutcome | null;
}

export interface StageView {
  scene: Scene;
  fighters: [FighterView, FighterView];
  winner: PlayerSlot | null;
}

export type Cue =
  | { type: "scene"; scene: Scene }
  | { type: "key"; slot: PlayerSlot; text: string; index: number; wrong: boolean }
  | { type: "erase"; slot: PlayerSlot; index: number }
  | { type: "attack"; slot: PlayerSlot; tier: Tier; damage: number; stumble: boolean; special: boolean }
  /** the line went away without landing: the round ended under it */
  | { type: "drop"; slot: PlayerSlot };

const idleFighter: FighterView = {
  hp: 100,
  maxHp: 100,
  text: null,
  typed: 0,
  wrong: [],
  generation: 0,
  outcome: null,
};

export const titleView: StageView = { scene: "title", fighters: [idleFighter, idleFighter], winner: null };

/** How a finished match plays out: the last blow or the bell, then the rest. */
export type FinalAct = "blow" | "time" | "knockout" | "ending";

function sceneFor(match: MatchState, act: FinalAct): Scene {
  if (match.phase === "arena") return "arena";
  if (match.phase === "results" && (act === "knockout" || act === "ending")) return act;
  // The set changes during the intermission, so the next round opens on it.
  const round = match.pending?.round ?? match.round.round;
  return round === "trigger" ? "debate" : round;
}

function fighterView(round: RoundState, slot: PlayerSlot, match: MatchState): FighterView {
  const player = round.players[slot];
  const line = match.phase === "round" ? activeLine(player) : null;
  return {
    hp: player.hp,
    maxHp: Math.max(100, round.players[0].hp, round.players[1].hp),
    text: line?.text ?? null,
    typed: line && player.progress ? player.progress.charIndex : 0,
    wrong: line && player.progress ? player.progress.wrongIndices : [],
    generation: match.generation[slot],
    outcome: match.lineOutcome[slot],
  };
}

export function stageView(match: MatchState, act: FinalAct): StageView {
  return {
    scene: sceneFor(match, act),
    fighters: [fighterView(match.round, 0, match), fighterView(match.round, 1, match)],
    winner: match.outcome?.winner ?? null,
  };
}

export function cuesBetween(before: StageView, after: StageView): Cue[] {
  const cues: Cue[] = [];
  if (before.scene !== after.scene) cues.push({ type: "scene", scene: after.scene });

  for (const slot of [0, 1] as const) {
    const was = before.fighters[slot];
    const is = after.fighters[slot];
    const newDeal = was.generation !== is.generation;
    const typedBefore = newDeal || was.text !== is.text ? 0 : was.typed;

    // A line that landed was already thrown by its attack cue.
    if (was.text !== null && was.typed > 0 && !was.outcome && !is.outcome && (newDeal || is.text === null)) {
      cues.push({ type: "drop", slot });
    }
    if (is.text !== null) {
      // Snapshots arrive at ~10Hz, so one step can carry several characters. An
      // opponent's snapshot says how many errors stand, not where, and pins
      // them to the newest characters: only a rise in the count is news.
      const newErrors = is.wrong.length - (typedBefore === 0 ? 0 : was.wrong.length);
      for (let index = typedBefore; index < is.typed; index++) {
        cues.push({ type: "key", slot, text: is.text, index, wrong: index >= is.typed - newErrors });
      }
      for (let index = typedBefore - 1; index >= is.typed; index--) cues.push({ type: "erase", slot, index });
    }
    if (is.outcome && is.outcome !== was.outcome) {
      cues.push({
        type: "attack",
        slot,
        tier: is.outcome.tier,
        damage: is.outcome.damage,
        stumble: is.outcome.selfDamage > 0,
        special: is.outcome.specialConsumed,
      });
    }
  }
  return cues;
}
