/**
 * The words, as things. Every key puts a solid letter on stage; finishing the
 * line throws them; what is left lies on the floor until the match ends.
 */

import * as THREE from "three";
import { Font, type FontData } from "three/addons/loaders/FontLoader.js";
import type { PlayerSlot, Tier } from "@typefeud/game";
import letterforms from "./letterforms.json";
import { COLOR, extrude, ink, mesh } from "./toon";

const font = new Font(letterforms as unknown as FontData);
const advance = letterforms.glyphs as Record<string, { ha: number }>;

/** Letters charged up per fighter before new ones merge into the pile. */
const MAX_CHARGED = 64;
const MAX_DEBRIS = 130;
const WORD_SIZE = 0.54;
const WORD_WIDTH = 3.0;
const CHARGED_SIZE = 0.21;

type State = "word" | "charged" | "hammer" | "thrown" | "debris";

interface Letter {
  mesh: THREE.Mesh;
  slot: PlayerSlot;
  index: number;
  state: State;
  velocity: THREE.Vector3;
  spin: THREE.Vector3;
  target: THREE.Vector3;
  size: number;
  /** charged and hammer: place in the pile */
  place: number;
  /** thrown: seconds until it leaves, then seconds in flight */
  wait: number;
  flight: number;
  from: THREE.Vector3;
  arc: number;
  age: number;
}

const geometries = new Map<string, THREE.BufferGeometry>();

function glyph(character: string, color: string, line = 0.04): THREE.BufferGeometry | null {
  const key = color + character + line;
  const cached = geometries.get(key);
  if (cached) return cached;
  if (!advance[character]) return null;
  const solid = extrude(font.generateShapes(character, 1), 0.24, 0.035, 2);
  solid.computeBoundingBox();
  const centre = solid.boundingBox!.getCenter(new THREE.Vector3());
  solid.translate(-centre.x, -0.36, 0);
  const geometry = ink(solid, color, line);
  geometries.set(key, geometry);
  return geometry;
}

/** Bold standalone letters for the set itself, like the "k." that began it. */
export function signLetter(character: string, color: string): THREE.Mesh {
  return mesh(glyph(character, color, 0.018)!);
}

function wordAround(text: string, index: number): { start: number; word: string } {
  const start = text.lastIndexOf(" ", index) + 1;
  const end = text.indexOf(" ", index);
  return { start, word: text.slice(start, end === -1 ? undefined : end) };
}

const width = (text: string) => [...text].reduce((sum, character) => sum + (advance[character]?.ha ?? 400) / 940, 0);

const random = (low: number, high: number) => low + Math.random() * (high - low);

export interface Throw {
  slot: PlayerSlot;
  tier: Tier;
  /** seconds until first contact */
  contact: number;
  target: THREE.Vector3;
  /** set when the letters are swung rather than thrown */
  grip: THREE.Object3D | null;
}

export class LetterField {
  readonly group = new THREE.Group();
  /** y of the floor, or null when there is nothing under the fighters */
  floor = 0;
  private letters: Letter[] = [];
  private readonly grips: [THREE.Object3D | null, THREE.Object3D | null] = [null, null];
  private readonly swing: [number, number] = [0, 0];
  private time = 0;
  private readonly scratch = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();

  constructor(private readonly homes: readonly [number, number]) {}

  key(slot: PlayerSlot, text: string, index: number, wrong: boolean): void {
    const character = text[index]!;
    if (character === " ") {
      this.charge(slot);
      return;
    }
    const color = wrong ? COLOR.error : slot === 0 ? COLOR.you : COLOR.opponent;
    const geometry = glyph(character, color);
    if (!geometry) return;

    const { start, word } = wordAround(text, index);
    const size = Math.min(WORD_SIZE, WORD_WIDTH / Math.max(1, width(word)));
    const before = width(text.slice(start, index)) + (advance[character]!.ha / 940) * 0.5;
    // Each fighter's words have their own height, so the two never overlap.
    const left = slot === 0 ? -1.6 : 1.6 - width(word) * size;

    const letter = mesh(geometry);
    letter.receiveShadow = false;
    letter.position.set(this.homes[slot] * 0.72, 1.5, 0.45);
    letter.scale.setScalar(0.01);
    this.group.add(letter);
    this.letters.push({
      mesh: letter,
      slot,
      index,
      state: "word",
      velocity: new THREE.Vector3(),
      spin: new THREE.Vector3(),
      target: new THREE.Vector3(left + before * size, (slot === 0 ? 1.3 : 2.1) + (wrong ? -0.09 : 0), 0.55),
      size,
      place: 0,
      wait: 0,
      flight: 0,
      from: new THREE.Vector3(),
      arc: 0,
      age: 0,
    });
    if (wrong) letter.rotation.z = 0.42;
  }

  /** A finished word leaves the front line and joins the pile behind. */
  private charge(slot: PlayerSlot): void {
    const charged = this.letters.filter((letter) => letter.slot === slot && letter.state === "charged").length;
    let place = charged;
    for (const letter of this.letters) {
      if (letter.slot !== slot || letter.state !== "word") continue;
      if (place >= MAX_CHARGED) {
        letter.state = "debris";
        this.scatter(letter, 0.6);
        continue;
      }
      letter.state = "charged";
      letter.place = place++;
      letter.size = CHARGED_SIZE;
    }
  }

  erase(slot: PlayerSlot, index: number): void {
    const letter = this.letters.findLast(
      (candidate) =>
        candidate.slot === slot &&
        candidate.index === index &&
        (candidate.state === "word" || candidate.state === "charged"),
    );
    if (!letter) return;
    letter.state = "debris";
    this.scatter(letter, 0.5);
  }

  drop(slot: PlayerSlot): void {
    for (const letter of this.held(slot)) {
      letter.state = "debris";
      this.scatter(letter, 0.5);
    }
  }

  private held(slot: PlayerSlot): Letter[] {
    return this.letters.filter(
      (letter) =>
        letter.slot === slot && (letter.state === "word" || letter.state === "charged" || letter.state === "hammer"),
    );
  }

  attack({ slot, tier, contact, target, grip }: Throw): void {
    const held = this.held(slot);
    if (grip) {
      this.grips[slot] = grip;
      this.swing[slot] = contact;
      held.forEach((letter, i) => {
        letter.state = "hammer";
        letter.place = i;
        letter.size = 0.32;
      });
      return;
    }
    // Later letters trail in over the length of the move.
    const tail = tier === "jab" ? 0.12 : tier === "combo" ? 0.32 : 0.4;
    held.forEach((letter, i) => {
      letter.state = "thrown";
      letter.from.copy(letter.mesh.position);
      letter.target.copy(target).add(new THREE.Vector3(random(-0.25, 0.25), random(-0.45, 0.45), random(-0.1, 0.35)));
      letter.flight = contact * 0.8;
      letter.wait = contact * 0.2 + (held.length > 1 ? i / (held.length - 1) : 0) * tail;
      letter.arc = random(-0.2, 0.7) * (tier === "jab" ? 0.4 : 1);
      letter.age = 0;
      letter.size = Math.max(letter.size, 0.26);
      letter.spin.set(random(-9, 9), random(-9, 9), random(-9, 9));
    });
  }

  private scatter(letter: Letter, force: number, away = 0): void {
    letter.velocity.set(random(-1.6, 1.6) * force + away, random(1.2, 4.6) * force, random(-0.4, 2) * force);
    letter.spin.set(random(-10, 10), random(-10, 10), random(-10, 10));
    letter.age = 0;
  }

  clear(): void {
    for (const letter of this.letters) this.group.remove(letter.mesh);
    this.letters = [];
  }

  update(dt: number, still: boolean): void {
    this.time += dt;
    const follow = 1 - Math.exp(-dt * 20);
    for (const slot of [0, 1] as const) {
      if (!this.grips[slot]) continue;
      this.swing[slot] -= dt;
      if (this.swing[slot] <= -0.02) {
        this.grips[slot] = null;
        for (const letter of this.letters) {
          if (letter.slot !== slot || letter.state !== "hammer") continue;
          letter.state = "debris";
          this.scatter(letter, 1.1, slot === 0 ? 1.4 : -1.4);
        }
      }
    }

    let debris = 0;
    for (const letter of this.letters) {
      const { mesh: body } = letter;
      letter.age += dt;
      switch (letter.state) {
        case "word": {
          body.position.lerp(letter.target, still ? 1 : follow);
          const size = body.scale.x + (letter.size - body.scale.x) * follow;
          body.scale.setScalar(size);
          break;
        }
        case "charged": {
          this.pile(letter, still);
          body.position.lerp(letter.target, follow * 0.6);
          body.scale.setScalar(body.scale.x + (letter.size - body.scale.x) * follow);
          break;
        }
        case "hammer": {
          const grip = this.grips[letter.slot];
          if (!grip) break;
          this.block(letter);
          grip.localToWorld(letter.target);
          body.position.lerp(letter.target, Math.min(1, follow * 2.4));
          body.quaternion.slerp(grip.getWorldQuaternion(this.turn), Math.min(1, follow * 2.4));
          body.scale.setScalar(body.scale.x + (letter.size - body.scale.x) * follow);
          break;
        }
        case "thrown": {
          if (letter.wait > 0) {
            letter.wait -= dt;
            letter.age = 0;
            break;
          }
          const t = Math.min(1, letter.age / letter.flight);
          body.position.lerpVectors(letter.from, letter.target, t * t);
          body.position.y += Math.sin(t * Math.PI) * letter.arc;
          body.rotation.x += letter.spin.x * dt;
          body.rotation.y += letter.spin.y * dt;
          body.scale.setScalar(body.scale.x + (letter.size - body.scale.x) * follow);
          if (t === 1) {
            letter.state = "debris";
            this.scatter(letter, 0.8, letter.slot === 0 ? -0.6 : 0.6);
          }
          break;
        }
        case "debris":
          debris++;
          this.fall(letter, dt);
      }
    }

    for (let i = 0; debris > MAX_DEBRIS && i < this.letters.length;) {
      if (this.letters[i]!.state !== "debris") {
        i++;
        continue;
      }
      this.group.remove(this.letters[i]!.mesh);
      this.letters.splice(i, 1);
      debris--;
    }
  }

  /** A slowly turning ball of words over the shoulder. */
  private pile(letter: Letter, still: boolean): void {
    const direction = letter.slot === 0 ? -1 : 1;
    const radius = 0.12 + Math.cbrt(letter.place) * 0.12;
    const angle = letter.place * 2.399 + (still ? 0 : this.time * 1.3);
    const height = 1 - ((letter.place * 0.618) % 1) * 2;
    const ring = Math.sqrt(1 - height * height);
    letter.target.set(
      this.homes[letter.slot] + direction * 0.98 + Math.cos(angle) * ring * radius,
      1.75 + height * radius,
      0.1 + Math.sin(angle) * ring * radius,
    );
    letter.mesh.rotation.set(0, Math.sin(angle) * 0.4, letter.mesh.rotation.z * 0.96);
  }

  /** The hammer: a few letters for a handle, the rest packed into the head. */
  private block(letter: Letter): void {
    const handle = 5;
    if (letter.place < handle) {
      letter.target.set(0, -0.1 - letter.place * 0.17, 0);
      return;
    }
    const place = letter.place - handle;
    letter.target.set(
      ((place % 6) - 2.5) * 0.2,
      -1.0 - (Math.floor(place / 6) % 4) * 0.19,
      (Math.floor(place / 24) - 1) * 0.22,
    );
  }

  private fall(letter: Letter, dt: number): void {
    const { mesh: body, velocity, spin } = letter;
    const rest = this.floor + letter.size * 0.17;
    const resting = body.position.y <= rest + 0.001 && Math.abs(velocity.y) < 0.4;
    if (resting) {
      body.position.y = rest;
      velocity.set(0, 0, 0);
      return;
    }
    velocity.y -= 11 * dt;
    body.position.addScaledVector(velocity, dt);
    body.rotation.x += spin.x * dt;
    body.rotation.y += spin.y * dt;
    body.rotation.z += spin.z * dt;
    if (body.position.y < rest) {
      body.position.y = rest;
      velocity.set(velocity.x * 0.55, Math.abs(velocity.y) * 0.34, velocity.z * 0.55);
      spin.multiplyScalar(0.4);
      if (velocity.y < 0.7) {
        // Lie flat, whichever face is closest.
        body.rotation.x = -Math.PI / 2;
        body.rotation.y = 0;
        velocity.y = 0;
      }
    }
  }

  /** Every letter on stage bursts out from one point. For the knockout. */
  burst(centre: THREE.Vector3): void {
    for (const letter of this.letters) {
      letter.state = "debris";
      if (letter.mesh.position.distanceTo(centre) > 1.2) {
        letter.mesh.position.copy(centre).add(this.scratch.set(random(-1, 1), random(-1, 1), random(-1.6, -0.3)));
      }
      this.scatter(letter, 1.5);
    }
  }

  dispose(): void {
    this.clear();
    for (const geometry of geometries.values()) geometry.dispose();
    geometries.clear();
  }
}
