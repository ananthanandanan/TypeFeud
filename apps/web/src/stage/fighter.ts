/** One chat-bubble fighter: the body, the springs that move it, and the face. */

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { PlayerSlot } from "@typefeud/game";
import { FaceTexture } from "./face";
import { JOINTS, STANCES, type Face, type Joint, type Move, type Pose, type Stance } from "./poses";
import { COLOR, extrude, ink, mesh, put } from "./toon";

const THIGH = 0.44;
const SHIN = 0.42;
const FOOT = 0.14;
/** How far each fighter turns from the camera toward the other. */
const FACING = 0.86;
/** Never sink the body into the floor, whatever the legs are doing. */
const LOWEST_HIP = 0.36;

interface Limb {
  upper: THREE.Group;
  lower: THREE.Group;
}

const sphere = (radius: number) => new THREE.SphereGeometry(radius, 18, 14);
const capsule = (radius: number, length: number) => new THREE.CapsuleGeometry(radius, length, 6, 16);

function bubble(width: number, height: number, tail: -1 | 1): THREE.BufferGeometry {
  const w = width / 2;
  const h = height / 2;
  const r = 0.2;
  const shape = new THREE.Shape();
  shape.moveTo(-w + r, h);
  shape.lineTo(w - r, h);
  shape.quadraticCurveTo(w, h, w, h - r);
  shape.lineTo(w, -h + r);
  if (tail === 1) {
    shape.quadraticCurveTo(w, -h, w - 0.08, -h - 0.02);
    shape.lineTo(w + 0.02, -h - 0.26);
    shape.lineTo(w - 0.38, -h);
  } else {
    shape.quadraticCurveTo(w, -h, w - r, -h);
  }
  if (tail === -1) {
    shape.lineTo(-w + 0.38, -h);
    shape.lineTo(-w - 0.02, -h - 0.26);
    shape.lineTo(-w + 0.08, -h - 0.02);
    shape.quadraticCurveTo(-w, -h, -w, -h + r);
  } else {
    shape.lineTo(-w + r, -h);
    shape.quadraticCurveTo(-w, -h, -w, -h + r);
  }
  shape.lineTo(-w, h - r);
  shape.quadraticCurveTo(-w, h, -w + r, h);
  return extrude(shape, 0.36, 0.1, 5);
}

export class Fighter {
  readonly root = new THREE.Group();
  /** in the near hand: where a hammer is held */
  readonly grip = new THREE.Object3D();
  readonly head = new THREE.Group();
  readonly direction: 1 | -1;
  stance: Stance = "debate";
  /** 0..1, how much of the health bar is gone */
  worn = 0;
  mood: Face = "calm";

  private readonly body = new THREE.Group();
  private readonly hips = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly near: Limb;
  private readonly far: Limb;
  private readonly nearLeg: Limb;
  private readonly farLeg: Limb;
  private readonly glasses: THREE.Mesh | null = null;
  private readonly microphone: THREE.Mesh;
  private readonly noodles: THREE.Mesh;
  private readonly face = new FaceTexture();

  private readonly value = Object.fromEntries(JOINTS.map((joint) => [joint, 0])) as Record<Joint, number>;
  private readonly speed = Object.fromEntries(JOINTS.map((joint) => [joint, 0])) as Record<Joint, number>;
  private move: { move: Move; time: number; strength: number } | null = null;
  private time: number;
  private typingFor = 0;
  private tap = 0;
  private airborne: { velocity: THREE.Vector3; spin: number } | null = null;

  constructor(
    private readonly slot: PlayerSlot,
    private readonly home: number,
  ) {
    this.direction = slot === 0 ? 1 : -1;
    this.time = slot * 1.7;
    const color = slot === 0 ? COLOR.you : COLOR.opponent;
    // The camera-side limb is on opposite sides of the two bodies.
    const nearSide = slot === 0 ? -1 : 1;

    this.root.add(this.body);
    this.body.add(this.hips);
    this.hips.add(this.torso);

    this.torso.add(slot === 0 ? this.hoodie(color) : this.puffer(color));
    this.near = this.arm(color, nearSide);
    this.far = this.arm(color, -nearSide);
    this.nearLeg = this.leg(nearSide);
    this.farLeg = this.leg(-nearSide);

    this.head.position.set(0, 0.86, 0.02);
    this.torso.add(this.head);
    const [width, height] = slot === 0 ? [1.36, 0.86] : [1.0, 0.98];
    const skull = mesh(
      ink(put(bubble(width, height, slot === 0 ? -1 : 1), { at: [0, height / 2 + 0.06, 0] }), color, 0.034),
    );
    this.head.add(skull);

    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 0.9),
      new THREE.MeshBasicMaterial({ map: this.face.texture, transparent: true, depthWrite: false }),
    );
    plate.position.set(0, height / 2 + 0.06, 0.29);
    this.head.add(plate);

    if (slot === 1) {
      const ring = (x: number) =>
        ink(put(new THREE.TorusGeometry(0.16, 0.024, 8, 26), { at: [x, 0, 0] }), "#20262d", 0);
      this.glasses = mesh(
        ring(-0.195),
        ring(0.195),
        ink(put(new THREE.BoxGeometry(0.09, 0.03, 0.03), {}), "#20262d", 0),
      );
      this.glasses.position.set(0, height / 2 + 0.09, 0.33);
      this.head.add(this.glasses);
    }

    this.microphone = mesh(
      ink(put(new THREE.CylinderGeometry(0.045, 0.035, 0.34, 12), { at: [0, 0, 0] }), "#232a32", 0.018),
      ink(put(sphere(0.09), { at: [0, 0.2, 0] }), "#aab4be", 0.018),
    );
    this.microphone.position.set(0, -0.5, 0.06);
    this.microphone.rotation.x = Math.PI - 0.35;
    this.near.lower.add(this.microphone);

    this.noodles = mesh(
      ink(put(new THREE.CylinderGeometry(0.17, 0.12, 0.26, 4), { turn: [0, Math.PI / 4, 0] }), "#f3ead8", 0.02),
      ink(
        put(new THREE.TorusGeometry(0.08, 0.035, 6, 14), { at: [0, 0.14, 0], turn: [Math.PI / 2, 0, 0] }),
        "#e9c46a",
        0.01,
      ),
      ink(
        put(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 6), { at: [0.05, 0.26, 0], turn: [0.3, 0, 0.3] }),
        "#b5563b",
        0,
      ),
    );
    this.noodles.position.set(0, -0.4, 0.1);
    this.noodles.rotation.x = 1.5;
    this.near.lower.add(this.noodles);

    this.grip.position.set(0, -0.36, 0);
    // Undo the body's turn, so what is held shows its face to the camera.
    this.grip.rotation.y = -FACING * this.direction;
    this.near.lower.add(this.grip);
    this.reset("debate");
  }

  private hoodie(color: string): THREE.Mesh {
    return mesh(
      ink(put(capsule(0.33, 0.24), { scale: [1.08, 1, 0.84], at: [0, 0.36, 0] }), color),
      ink(put(new THREE.TorusGeometry(0.26, 0.1, 10, 22), { turn: [1.25, 0, 0], at: [0, 0.72, -0.04] }), "#4a9fd3"),
      ink(
        put(new THREE.TorusGeometry(0.33, 0.055, 8, 22), {
          turn: [Math.PI / 2, 0, 0],
          scale: [1, 1, 1],
          at: [0, 0.07, 0],
        }),
        "#4a9fd3",
      ),
      ink(put(new RoundedBoxGeometry(0.4, 0.2, 0.08, 3, 0.04), { at: [0, 0.24, 0.27] }), "#4a9fd3", 0.018),
      ink(put(capsule(0.016, 0.16), { at: [-0.08, 0.54, 0.31] }), "#ffffff", 0.01),
      ink(put(capsule(0.016, 0.12), { at: [0.08, 0.56, 0.31] }), "#ffffff", 0.01),
    );
  }

  private puffer(color: string): THREE.Mesh {
    const roll = (y: number, radius: number) =>
      ink(put(sphere(radius), { scale: [1.08, 0.42, 0.9], at: [0, y, 0] }), color);
    return mesh(
      roll(0.1, 0.36),
      roll(0.29, 0.4),
      roll(0.48, 0.4),
      roll(0.66, 0.35),
      ink(put(new THREE.TorusGeometry(0.2, 0.09, 10, 20), { turn: [Math.PI / 2, 0, 0], at: [0, 0.8, 0] }), color),
      ink(put(new THREE.BoxGeometry(0.035, 0.66, 0.05), { at: [0, 0.38, 0.35] }), "#fff1cf", 0.01),
    );
  }

  private arm(color: string, side: number): Limb {
    const upper = new THREE.Group();
    const lower = new THREE.Group();
    upper.position.set(side * 0.38, 0.62, 0);
    lower.position.y = -0.36;
    upper.add(lower);
    this.torso.add(upper);

    if (this.slot === 0) {
      upper.add(mesh(ink(put(capsule(0.13, 0.2), { at: [0, -0.16, 0] }), color)));
      lower.add(
        mesh(
          ink(put(capsule(0.135, 0.12), { at: [0, -0.12, 0] }), color),
          ink(
            put(new THREE.TorusGeometry(0.11, 0.04, 8, 16), { turn: [Math.PI / 2, 0, 0], at: [0, -0.24, 0] }),
            "#4a9fd3",
          ),
        ),
      );
    } else {
      const roll = (y: number, radius: number) =>
        ink(put(sphere(radius), { scale: [1, 0.66, 1], at: [0, y, 0] }), color);
      upper.add(mesh(roll(-0.04, 0.17), roll(-0.2, 0.165)));
      lower.add(mesh(roll(0.0, 0.16), roll(-0.15, 0.15)));
    }
    const skin = this.slot === 0 ? "#6cc3f2" : "#f0ad1e";
    lower.add(
      mesh(
        ink(put(sphere(0.165), { scale: [0.9, 1, 1], at: [0, -0.36, 0] }), skin),
        ink(put(sphere(0.07), { at: [-side * 0.1, -0.31, 0.11] }), skin),
      ),
    );
    return { upper, lower };
  }

  private leg(side: number): Limb {
    const cloth = this.slot === 0 ? "#8b949e" : "#2a3038";
    const upper = new THREE.Group();
    const lower = new THREE.Group();
    upper.position.set(side * 0.18, 0, 0);
    lower.position.y = -THIGH;
    upper.add(lower);
    this.hips.add(upper);
    upper.add(mesh(ink(put(capsule(0.15, THIGH - 0.14), { at: [0, -THIGH / 2, 0] }), cloth)));
    const shin = ink(put(capsule(0.13, SHIN - 0.16), { at: [0, -SHIN / 2 + 0.03, 0] }), cloth);

    if (this.slot === 0) {
      const pink = "#f3a9c4";
      const ear = (x: number) =>
        ink(put(capsule(0.035, 0.14), { turn: [-0.25, 0, x * 2], at: [x, -SHIN + 0.2, 0.16] }), pink, 0.018);
      const eye = (x: number) => ink(put(sphere(0.02), { at: [x, -SHIN + 0.05, 0.31] }), COLOR.ink, 0);
      lower.add(
        mesh(
          shin,
          ink(put(sphere(0.17), { scale: [0.95, 0.72, 1.4], at: [0, -SHIN - 0.01, 0.1] }), pink),
          ear(-0.07),
          ear(0.07),
          eye(-0.06),
          eye(0.06),
        ),
      );
    } else {
      lower.add(
        mesh(
          shin,
          ink(put(new RoundedBoxGeometry(0.27, 0.2, 0.46, 4, 0.09), { at: [0, -SHIN + 0.02, 0.08] }), "#ffffff"),
          ink(put(new RoundedBoxGeometry(0.3, 0.09, 0.52, 3, 0.04), { at: [0, -SHIN - 0.09, 0.08] }), "#d6dde4"),
        ),
      );
    }
    return { upper, lower };
  }

  reset(stance: Stance): void {
    this.stance = stance;
    this.move = null;
    this.airborne = null;
    this.body.position.set(0, 0, 0);
    this.body.rotation.set(0, 0, 0);
    if (this.glasses) this.glasses.visible = true;
    for (const joint of JOINTS) {
      this.value[joint] = STANCES[stance][joint] ?? 0;
      this.speed[joint] = 0;
    }
  }

  play(move: Move, strength = 1): void {
    this.move = { move, time: 0, strength };
  }

  /** One accepted keystroke: a tap of the hand and a second of typing dots. */
  type(): void {
    this.typingFor = 0.9;
    this.tap = 1;
  }

  celebrate(): void {
    this.move = null;
    this.stance = "win";
    this.typingFor = 0;
    this.mood = "smug";
  }

  launch(still: boolean): void {
    this.move = null;
    this.airborne = still
      ? { velocity: new THREE.Vector3(), spin: 0 }
      : { velocity: new THREE.Vector3(-this.direction * 0.7, 3.6, 0), spin: 3.4 };
    this.body.rotation.z = this.direction * 0.35;
    if (this.glasses) this.glasses.visible = false;
  }

  headPosition(target: THREE.Vector3): THREE.Vector3 {
    return this.head.getWorldPosition(target).add(new THREE.Vector3(0, 0.5, 0));
  }

  update(dt: number, still: boolean): void {
    this.time += dt;
    this.typingFor = Math.max(0, this.typingFor - dt);
    this.tap *= Math.exp(-dt * 14);

    let target: Pose = { ...STANCES[this.stance] };
    let snap = 90;
    let face: Face = this.mood;
    if (this.move) {
      this.move.time += dt * 1000;
      const { move, time, strength } = this.move;
      const beat = move.beats.findLast((candidate) => candidate.at <= time);
      if (time >= move.ends) this.move = null;
      else if (beat) {
        const scaled = Object.fromEntries(
          Object.entries(beat.pose).map(([joint, angle]) => [joint, joint === "step" ? angle * strength : angle]),
        );
        target = { ...target, ...scaled };
        snap = beat.snap ?? snap;
        face = beat.face ?? face;
      }
    } else if (!still) {
      this.idle(target);
    }

    const damping = 2 * Math.sqrt(snap) * (snap > 600 ? 0.72 : 0.58);
    for (const joint of JOINTS) {
      this.speed[joint] += (snap * ((target[joint] ?? 0) - this.value[joint]) - damping * this.speed[joint]) * dt;
      this.value[joint] += this.speed[joint] * dt;
    }
    if (this.airborne) {
      face = "out";
      this.fly(dt);
    }
    this.apply();

    this.microphone.visible = this.stance === "roast";
    this.noodles.visible = this.stance === "sit" && this.slot === 0;
    this.face.draw({
      face,
      cracks: Math.min(3, Math.floor(this.worn * 4)),
      dots: this.typingFor > 0 && !still ? 1 + (Math.floor(this.time * 6) % 3) : 0,
      blink: !still && (this.time * 0.31 + this.slot * 0.4) % 1 < 0.035,
      brows: this.slot === 1 ? "raised" : "straight",
    });
  }

  private idle(target: Pose): void {
    const breath = Math.sin(this.time * 2.4);
    const add = (joint: Joint, amount: number) => (target[joint] = (target[joint] ?? 0) + amount);
    add("squash", breath * 0.012);
    add("headPitch", breath * 0.02);
    add("nearArm", breath * 0.04);
    add("farArm", -breath * 0.04);
    add("headRoll", Math.sin(this.time * 1.1) * 0.025);
    if (this.stance === "fight") add("lift", Math.max(0, Math.sin(this.time * 6)) * 0.03);
    if (this.typingFor > 0) {
      add("lean", 0.1);
      add("farArm", 0.35 + this.tap * 0.3);
      add("headPitch", this.tap * 0.07);
    }
    // Worn down: shoulders drop and the head hangs.
    if (this.stance !== "sit" && this.stance !== "win") {
      add("lean", this.worn * 0.16);
      add("headPitch", this.worn * 0.14);
    }
  }

  private fly(dt: number): void {
    const flight = this.airborne!;
    if (flight.spin) flight.velocity.y -= 4.2 * dt;
    this.body.position.addScaledVector(flight.velocity, dt);
    this.body.rotation.z += flight.spin * dt * this.direction * 0.5;
    this.body.position.y = Math.max(this.body.position.y, 0.5);
    Object.assign(this.value, {
      nearArm: 2.2,
      farArm: 2.4,
      nearOut: 0.9,
      farOut: 0.9,
      nearLeg: 0.8,
      farLeg: 0.2,
      headPitch: -0.2,
      step: 1.5,
      lift: 0,
    });
  }

  private apply(): void {
    const v = this.value;
    const side = this.slot === 0 ? -1 : 1;
    // Sitting friends look out at the sunrise; fighters look at each other.
    const facing =
      this.stance === "sit"
        ? 0.32 * (this.slot === 0 ? -1 : 1)
        : this.stance === "win"
          ? 0.3 * this.direction
          : FACING * this.direction;
    this.root.position.set(this.home + v.step * this.direction, 0, 0);
    this.hips.rotation.set(v.pitch, facing, 0);

    const drop = (hip: number, knee: number) => THIGH * Math.cos(hip) + SHIN * Math.cos(hip - knee) + FOOT;
    this.hips.position.y =
      Math.max(LOWEST_HIP, drop(v.nearLeg, v.nearKnee), drop(v.farLeg, v.farKnee)) + Math.max(-0.1, v.lift);
    this.hips.scale.set(1 + v.squash * 0.5, 1 - v.squash, 1 + v.squash * 0.5);

    this.torso.rotation.set(v.lean, v.twist * -side, 0);
    this.head.rotation.set(v.headPitch - v.lean * 0.4, -0.2 * this.direction - v.twist * -side * 0.7, v.headRoll);
    this.near.upper.rotation.set(-v.nearArm, 0, side * v.nearOut);
    this.near.lower.rotation.x = -v.nearElbow;
    this.far.upper.rotation.set(-v.farArm, 0, -side * v.farOut);
    this.far.lower.rotation.x = -v.farElbow;
    this.nearLeg.upper.rotation.x = -v.nearLeg;
    this.nearLeg.lower.rotation.x = v.nearKnee;
    this.farLeg.upper.rotation.x = -v.farLeg;
    this.farLeg.lower.rotation.x = v.farKnee;
  }

  dispose(): void {
    this.face.texture.dispose();
  }
}
