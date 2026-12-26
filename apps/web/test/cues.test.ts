import type { LineOutcome } from "@typefeud/game";
import { describe, expect, it } from "vitest";
import { cuesBetween, type FighterView, type StageView } from "../src/stage/cues";

const outcome: LineOutcome = {
  tier: "combo",
  damage: 13,
  selfDamage: 0,
  uncorrectedErrors: 0,
  lineWpm: 60,
  specialConsumed: false,
} as LineOutcome;

const fighter = (over: Partial<FighterView> = {}): FighterView => ({
  hp: 100,
  maxHp: 100,
  text: null,
  typed: 0,
  wrong: [],
  generation: 1,
  outcome: null,
  ...over,
});

const view = (you: Partial<FighterView> = {}, them: Partial<FighterView> = {}): StageView => ({
  scene: "debate",
  fighters: [fighter(you), fighter(them)],
  winner: null,
});

describe("cuesBetween", () => {
  it("says nothing when nothing changed", () => {
    const same = view({ text: "hi there", typed: 3 });
    expect(cuesBetween(same, { ...same })).toEqual([]);
  });

  it("throws a letter for the key that locks a line in", () => {
    expect(cuesBetween(view(), view({ text: "hi", typed: 1 }))).toEqual([
      { type: "key", slot: 0, text: "hi", index: 0, wrong: false },
    ]);
  });

  it("unpacks a snapshot that carries several characters", () => {
    const cues = cuesBetween(view({}, { text: "hello", typed: 1 }), view({}, { text: "hello", typed: 4 }));
    expect(cues.map((cue) => cue.type === "key" && cue.index)).toEqual([1, 2, 3]);
  });

  it("marks only new errors, though a snapshot pins old ones to the newest characters", () => {
    const before = view({}, { text: "hello", typed: 2, wrong: [1] });
    const after = view({}, { text: "hello", typed: 4, wrong: [3] });
    expect(cuesBetween(before, after).some((cue) => cue.type === "key" && cue.wrong)).toBe(false);
    const worse = view({}, { text: "hello", typed: 4, wrong: [2, 3] });
    expect(cuesBetween(before, worse).map((cue) => cue.type === "key" && cue.wrong)).toEqual([false, true]);
  });

  it("takes letters back on backspace", () => {
    expect(cuesBetween(view({ text: "hello", typed: 3 }), view({ text: "hello", typed: 2 }))).toEqual([
      { type: "erase", slot: 0, index: 2 },
    ]);
  });

  it("attacks once per landed line, and never drops what it threw", () => {
    const typing = view({ text: "hi", typed: 1 });
    const landed = view({ text: "hi", typed: 2, outcome });
    const dealt = view({ generation: 2 });
    expect(cuesBetween(typing, landed).map((cue) => cue.type)).toEqual(["key", "attack"]);
    expect(cuesBetween(landed, { ...landed })).toEqual([]);
    expect(cuesBetween(landed, dealt)).toEqual([]);
  });

  it("still lands the final blow when the match ends on the same step", () => {
    const cues = cuesBetween(view({ text: "hi", typed: 1 }), { ...view({ outcome }), scene: "knockout" });
    expect(cues.map((cue) => cue.type)).toEqual(["scene", "attack"]);
  });

  it("drops an unfinished line when the round ends under it", () => {
    expect(cuesBetween(view({}, { text: "hello", typed: 3 }), view())).toEqual([{ type: "drop", slot: 1 }]);
  });

  it("starts from the first character when the same line is dealt again", () => {
    const cues = cuesBetween(
      view({ text: "hi", typed: 2, generation: 1, outcome }),
      view({ text: "hi", typed: 1, generation: 2 }),
    );
    expect(cues).toEqual([{ type: "key", slot: 0, text: "hi", index: 0, wrong: false }]);
  });
});
