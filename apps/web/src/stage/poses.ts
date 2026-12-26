/**
 * How Mo and Dee move. Every joint is one number, every pose is a few of them,
 * and springs do the in-betweens. A move is poses on a clock.
 *
 * "near" is the limb on the camera's side, so one set of moves serves both
 * fighters without mirroring by hand. Angles are radians, forward is positive.
 */

import type { Tier } from "@typefeud/game";
import { CONTACT_MS } from "./timing";

export const JOINTS = [
  "step",
  "lift",
  "pitch",
  "lean",
  "twist",
  "headPitch",
  "headTurn",
  "headRoll",
  "nearArm",
  "nearOut",
  "nearElbow",
  "farArm",
  "farOut",
  "farElbow",
  "nearLeg",
  "nearKnee",
  "farLeg",
  "farKnee",
  "squash",
] as const;

export type Joint = (typeof JOINTS)[number];
export type Pose = Partial<Record<Joint, number>>;
export type Stance = "debate" | "roast" | "fight" | "sit" | "win";
export type Face = "calm" | "angry" | "shout" | "hurt" | "smug" | "out" | "tired";

export interface Beat {
  at: number;
  pose: Pose;
  /** spring stiffness; higher snaps */
  snap?: number;
  face?: Face;
}

export interface Move {
  beats: Beat[];
  ends: number;
}

export const STANCES: Record<Stance, Pose> = {
  debate: { nearArm: 0.35, nearElbow: 0.5, nearOut: 0.18, farArm: 0.25, farElbow: 0.45, farOut: 0.2, nearLeg: 0.1 },
  roast: {
    nearArm: 0.95,
    nearElbow: 1.75,
    nearOut: 0.12,
    farArm: 0.2,
    farOut: 0.45,
    farElbow: 0.5,
    nearLeg: 0.22,
    farLeg: -0.18,
  },
  fight: {
    lean: 0.16,
    nearArm: 0.85,
    nearElbow: 1.55,
    nearOut: 0.25,
    farArm: 1.05,
    farElbow: 1.45,
    farOut: 0.2,
    nearLeg: -0.35,
    nearKnee: 0.35,
    farLeg: 0.5,
    farKnee: 0.5,
  },
  sit: {
    lean: -0.12,
    nearArm: 0.75,
    nearElbow: 0.9,
    farArm: 0.6,
    farElbow: 1.1,
    nearLeg: 1.75,
    nearKnee: 1.0,
    farLeg: 1.5,
    farKnee: 0.35,
    headPitch: 0.08,
  },
  win: { nearArm: 2.9, nearOut: 0.2, farArm: 0.3, farOut: 0.35, farElbow: 0.7, nearLeg: 0.16, farLeg: -0.16 },
};

const c = CONTACT_MS;

/** Debate: words with gestures. Nobody touches anybody. */
const debate: Record<Tier, Move> = {
  jab: {
    ends: 420,
    beats: [
      { at: 0, pose: { nearArm: 0.9, nearElbow: 1.7, lean: -0.1 }, snap: 700 },
      { at: c.jab - 50, pose: { nearArm: 1.55, nearElbow: 0, lean: 0.28, step: 0.25 }, snap: 1500, face: "shout" },
    ],
  },
  combo: {
    ends: 720,
    beats: [
      { at: 0, pose: { nearArm: 1.0, nearElbow: 1.8, lean: -0.1, twist: 0.3 }, snap: 800 },
      { at: 80, pose: { nearArm: 1.5, nearElbow: 0.1, lean: 0.2, twist: -0.3, step: 0.15 }, snap: 1400, face: "shout" },
      { at: 200, pose: { farArm: 1.5, farElbow: 0.1, lean: 0.25, twist: 0.35, step: 0.25 }, snap: 1400, face: "shout" },
      {
        at: 330,
        pose: { nearArm: 1.6, farArm: 1.6, nearOut: 0.5, farOut: 0.5, lean: 0.32, step: 0.35 },
        snap: 1400,
        face: "shout",
      },
    ],
  },
  haymaker: {
    ends: 980,
    beats: [
      {
        at: 0,
        pose: { nearArm: 2.9, farArm: 2.9, nearElbow: 0.5, farElbow: 0.5, lean: -0.32, lift: 0.12, headPitch: -0.2 },
        snap: 420,
        face: "angry",
      },
      {
        at: c.haymaker - 60,
        pose: {
          nearArm: 1.0,
          farArm: 1.0,
          nearElbow: 0.1,
          farElbow: 0.1,
          lean: 0.62,
          step: 0.5,
          nearKnee: 0.5,
          nearLeg: 0.4,
        },
        snap: 1700,
        face: "shout",
      },
    ],
  },
};

/** Roast: the microphone stays up and the body does the rest. */
const mic: Pose = { nearArm: 1.05, nearElbow: 1.95, nearOut: 0.1 };
const roast: Record<Tier, Move> = {
  jab: {
    ends: 460,
    beats: [
      { at: 0, pose: { ...mic, lean: -0.16, headPitch: -0.12 }, snap: 700 },
      {
        at: c.jab - 50,
        pose: { ...mic, lean: 0.26, headPitch: 0.16, farArm: 1.2, farOut: 0.3 },
        snap: 1300,
        face: "shout",
      },
    ],
  },
  combo: {
    ends: 760,
    beats: [
      { at: 0, pose: { ...mic, lean: -0.1, twist: 0.25 }, snap: 800 },
      { at: 80, pose: { ...mic, lean: 0.22, farArm: 1.7, farOut: 0.2, squash: 0.06 }, snap: 1300, face: "shout" },
      { at: 210, pose: { ...mic, lean: 0.1, farArm: 0.8, farOut: 0.9, squash: -0.04 }, snap: 1300, face: "shout" },
      { at: 340, pose: { ...mic, lean: 0.3, farArm: 1.8, farOut: 0.6, step: 0.2 }, snap: 1300, face: "shout" },
    ],
  },
  haymaker: {
    ends: 1100,
    beats: [
      { at: 0, pose: { ...mic, lean: -0.42, headPitch: -0.3, farArm: 0.2, farOut: 0.6, nearKnee: 0.4 }, snap: 380 },
      {
        at: c.haymaker - 60,
        pose: { ...mic, lean: 0.42, headPitch: 0.2, farArm: 1.5, farOut: 1.35, step: 0.4, farLeg: -0.5 },
        snap: 1600,
        face: "shout",
      },
    ],
  },
};

/** Fight: now it is physical. */
const fight: Record<Tier, Move> = {
  jab: {
    ends: 420,
    beats: [
      { at: 0, pose: { nearArm: 1.0, nearElbow: 2.1, twist: 0.35, lean: 0.05 }, snap: 900 },
      {
        at: c.jab - 55,
        pose: { nearArm: 1.6, nearElbow: 0, nearOut: 0, twist: -0.6, lean: 0.35, step: 0.9 },
        snap: 2000,
        face: "angry",
      },
    ],
  },
  combo: {
    ends: 820,
    beats: [
      { at: 0, pose: { nearArm: 1.0, nearElbow: 2.1, twist: 0.4, step: 0.7 }, snap: 1000 },
      { at: 75, pose: { nearArm: 1.6, nearElbow: 0, twist: -0.6, lean: 0.3, step: 1.15 }, snap: 2000, face: "angry" },
      { at: 205, pose: { farArm: 1.6, farElbow: 0, twist: 0.6, lean: 0.3, step: 1.3 }, snap: 2000, face: "angry" },
      {
        at: 340,
        pose: {
          nearArm: 2.7,
          nearElbow: 0.5,
          twist: -0.5,
          lean: -0.15,
          step: 1.4,
          lift: 0.35,
          nearLeg: 0.9,
          nearKnee: 1.1,
        },
        snap: 2000,
        face: "shout",
      },
    ],
  },
  haymaker: {
    ends: 1150,
    beats: [
      {
        at: 0,
        pose: {
          nearArm: 3.5,
          farArm: 3.4,
          nearElbow: 0.5,
          farElbow: 0.5,
          lean: -0.45,
          twist: 0.4,
          step: 0.5,
          nearKnee: 0.8,
          nearLeg: 0.5,
          farLeg: -0.4,
        },
        snap: 480,
        face: "angry",
      },
      {
        at: c.haymaker - 75,
        pose: {
          nearArm: 1.25,
          farArm: 1.25,
          nearElbow: 0,
          farElbow: 0,
          lean: 0.6,
          twist: -0.35,
          step: 1.75,
          nearLeg: -0.7,
          farLeg: 0.85,
          farKnee: 0.8,
        },
        snap: 2100,
        face: "shout",
      },
      {
        at: 620,
        pose: {
          nearArm: 0.5,
          farArm: 0.2,
          farOut: 1.1,
          lean: 0.4,
          step: 1.3,
          nearLeg: -1.1,
          nearKnee: 0.8,
          headRoll: 0.2,
        },
        snap: 160,
        face: "calm",
      },
    ],
  },
};

export const ATTACKS: Record<"debate" | "roast" | "fight", Record<Tier, Move>> = { debate, roast, fight };

/** What each hit does to the person it lands on, from the moment of contact. */
export const REACTIONS: Record<Tier, Move> = {
  jab: {
    ends: 260,
    beats: [{ at: 0, pose: { lean: -0.22, headPitch: -0.3, step: -0.15 }, snap: 1500, face: "hurt" }],
  },
  combo: {
    ends: 560,
    beats: [
      { at: 0, pose: { lean: -0.25, headPitch: -0.3, headRoll: 0.2, step: -0.2 }, snap: 1500, face: "hurt" },
      { at: 130, pose: { lean: -0.12, headPitch: -0.2, headRoll: -0.3, step: -0.35 }, snap: 1500, face: "hurt" },
      {
        at: 270,
        pose: { lean: -0.45, headPitch: -0.5, step: -0.6, farLeg: 0.7, nearArm: 1.2 },
        snap: 1300,
        face: "hurt",
      },
    ],
  },
  haymaker: {
    ends: 1000,
    beats: [
      {
        at: 0,
        pose: {
          lean: -0.7,
          pitch: -0.35,
          headPitch: -0.5,
          lift: 0.65,
          step: -1.1,
          nearArm: 1.7,
          farArm: 1.9,
          nearOut: 0.7,
          farOut: 0.7,
          nearLeg: 1.0,
          farLeg: 0.7,
          nearKnee: 0.5,
        },
        snap: 1100,
        face: "hurt",
      },
      {
        at: 330,
        pose: {
          lean: 0.45,
          step: -1.3,
          nearKnee: 1.0,
          nearLeg: 0.8,
          farLeg: -0.3,
          farKnee: 0.6,
          headPitch: 0.4,
          headRoll: 0.25,
        },
        snap: 260,
        face: "hurt",
      },
    ],
  },
};

/** Errors left standing cost the typist too. SPEC §2.4. */
export const STUMBLE: Move = {
  ends: 420,
  beats: [
    {
      at: 0,
      pose: { lean: 0.4, headRoll: 0.35, step: 0.3, nearArm: 1.2, nearOut: 0.8, farOut: 0.9 },
      snap: 500,
      face: "hurt",
    },
  ],
};
