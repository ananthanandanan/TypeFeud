/**
 * The stage: one canvas, one loop, no game state. It is handed views of the
 * match and acts out the difference. Nothing here is ever read back.
 */

import * as THREE from "three";
import { cuesBetween, titleView, type Cue, type Scene, type StageView } from "./cues";
import { Fighter } from "./fighter";
import { LetterField } from "./letters";
import { ATTACKS, REACTIONS, STUMBLE, type Stance } from "./poses";
import { SetStage } from "./sets";
import type { Sound } from "./sound";
import { CONTACT_MS, KNOCKOUT_MS } from "./timing";
import { COLOR } from "./toon";
import type { PlayerSlot, Tier } from "@typefeud/game";

const HOMES = [-2.75, 2.75] as const;

const CAMERAS: Record<Scene, { at: [number, number, number]; look: [number, number, number]; width: number }> = {
  title: { at: [0, 1.9, 13], look: [0, 1.75, 0], width: 9.2 },
  arena: { at: [0, 1.3, 9], look: [0, 1.7, 0], width: 7.6 },
  debate: { at: [0, 2.1, 13], look: [0, 1.82, 0], width: 9.3 },
  roast: { at: [0, 1.75, 13], look: [0, 1.75, 0], width: 9.5 },
  fight: { at: [0, 2.0, 13], look: [0, 1.78, 0], width: 9.7 },
  knockout: { at: [0, 1.0, 12], look: [0, 2.2, 0], width: 9.4 },
  ending: { at: [0, 1.8, 12], look: [0, 1.6, 0], width: 9.4 },
};

const STANCE: Record<Scene, Stance> = {
  title: "debate",
  arena: "debate",
  debate: "debate",
  roast: "roast",
  fight: "fight",
  knockout: "fight",
  ending: "sit",
};

/** Everything the camera has to keep in frame, top to bottom. */
const VISIBLE_HEIGHT = 4.5;

interface Hit {
  at: number;
  slot: PlayerSlot;
  tier: Tier;
  special: boolean;
  /** the typist tripping over their own errors, not a blow */
  stumble: boolean;
}

export class Stage {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(24, 1, 0.5, 120);
  private readonly set: SetStage;
  private readonly fighters: [Fighter, Fighter];
  private readonly letters = new LetterField(HOMES);
  private readonly flash: THREE.Mesh;
  private readonly puffs: { mesh: THREE.Mesh; velocity: THREE.Vector3; life: number }[] = [];
  private readonly look = new THREE.Vector3();
  private readonly lookTarget = new THREE.Vector3();
  private readonly at = new THREE.Vector3();
  /** where the camera rests, before shake and sway */
  private readonly rest = new THREE.Vector3();
  private readonly observer: ResizeObserver;
  private view: StageView = titleView;
  private hits: Hit[] = [];
  private frame = 0;
  private last = 0;
  private clock = 0;
  private freeze = 0;
  private slow = 0;
  private shake = 0;
  private punch = 0;
  private flashLife = 0;
  private slowFrames = 0;
  private ratio = Math.min(window.devicePixelRatio, 2);

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly sound: Sound,
    private still: boolean,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.set = new SetStage(1024);
    this.fighters = [new Fighter(0, HOMES[0]), new Fighter(1, HOMES[1])];
    this.scene.add(this.set.group, this.set.extras, this.fighters[0].root, this.fighters[1].root, this.letters.group);

    const star = new THREE.Shape();
    for (let i = 0; i < 22; i++) {
      const reach = i % 2 ? 0.42 : 0.82 + ((i * 7) % 5) * 0.09;
      const angle = (i / 22) * Math.PI * 2;
      if (i) star.lineTo(Math.cos(angle) * reach, Math.sin(angle) * reach);
      else star.moveTo(Math.cos(angle) * reach, Math.sin(angle) * reach);
    }
    this.flash = new THREE.Mesh(new THREE.ShapeGeometry(star), new THREE.MeshBasicMaterial({ color: COLOR.momentum }));
    this.flash.visible = false;
    this.scene.add(this.flash);

    const feather = new THREE.SphereGeometry(0.09, 8, 6).scale(1, 0.45, 0.3);
    for (let i = 0; i < 26; i++) {
      const mesh = new THREE.Mesh(feather, new THREE.MeshBasicMaterial({ color: "#ffffff" }));
      mesh.visible = false;
      this.scene.add(mesh);
      this.puffs.push({ mesh, velocity: new THREE.Vector3(), life: 0 });
    }

    this.enter("title", true);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    this.resize();
    this.frame = requestAnimationFrame(this.tick);
  }

  setStill(still: boolean): void {
    this.still = still;
  }

  show(view: StageView): void {
    if (view === this.view) return;
    const cues = cuesBetween(this.view, view);
    this.view = view;
    for (const slot of [0, 1] as const) {
      const { hp, maxHp } = view.fighters[slot];
      this.fighters[slot].worn = view.scene === "title" || view.scene === "arena" ? 0 : 1 - hp / maxHp;
    }
    for (const cue of cues) this.perform(cue);
  }

  private perform(cue: Cue): void {
    switch (cue.type) {
      case "scene":
        this.enter(cue.scene, false);
        return;
      case "key":
        this.letters.key(cue.slot, cue.text, cue.index, cue.wrong);
        this.fighters[cue.slot].type();
        this.sound.key(cue.wrong, cue.slot === 0);
        return;
      case "erase":
        this.letters.erase(cue.slot, cue.index);
        return;
      case "drop":
        this.letters.drop(cue.slot);
        return;
      case "attack":
        this.attack(cue);
    }
  }

  private attack({ slot, tier, stumble, special }: Extract<Cue, { type: "attack" }>): void {
    const { scene } = this.view;
    const round = scene === "roast" || scene === "fight" ? scene : "debate";
    const attacker = this.fighters[slot];
    const victim = this.fighters[slot === 0 ? 1 : 0];
    attacker.play(ATTACKS[round][tier]);
    this.sound.whoosh(tier);

    const contact = CONTACT_MS[tier] / 1000;
    this.letters.attack({
      slot,
      tier,
      contact,
      target: victim.headPosition(new THREE.Vector3()).add(new THREE.Vector3(0, -0.35, 0.3)),
      grip: round === "fight" && tier === "haymaker" ? attacker.grip : null,
    });
    const strikes = tier === "combo" ? [0, 0.13, 0.27] : [0];
    strikes.forEach((offset, i) => {
      this.hits.push({
        at: this.clock + contact + offset,
        slot,
        tier: i < strikes.length - 1 ? "jab" : tier,
        special,
        stumble: false,
      });
    });
    if (stumble)
      this.hits.push({
        at: this.clock + ATTACKS[round][tier].ends / 1000,
        slot,
        tier: "jab",
        special: false,
        stumble: true,
      });
  }

  private land(hit: Hit): void {
    if (hit.stumble) {
      this.fighters[hit.slot].play(STUMBLE);
      return;
    }
    const victim = this.fighters[hit.slot === 0 ? 1 : 0];
    const weight = hit.tier === "haymaker" ? 1 : hit.tier === "combo" ? 0.6 : 0.3;
    // In an argument the words land. Only the fight sends anyone flying.
    victim.play(REACTIONS[hit.tier], this.view.scene === "fight" ? 1 : 0.45);
    this.sound.hit(hit.tier);
    if (this.view.scene === "roast" && hit.tier !== "jab") {
      this.set.applause();
      this.sound.crowd();
    }

    victim.headPosition(this.flash.position);
    this.flash.position.add(new THREE.Vector3(hit.slot === 0 ? -1 : 1, -0.35, 0.7));
    this.flash.rotation.z = Math.random() * 3;
    this.flash.scale.setScalar(0.5 + weight * 0.65 + (hit.special ? 0.35 : 0));
    this.flashLife = 0.09 + weight * 0.09;
    this.burst(this.flash.position, Math.round(4 + weight * 18));
    if (this.still) return;
    this.freeze = weight * 0.07;
    this.shake = Math.max(this.shake, weight * (hit.special ? 1.5 : 1));
    this.punch = Math.max(this.punch, weight);
  }

  private burst(centre: THREE.Vector3, count: number): void {
    let left = count;
    for (const puff of this.puffs) {
      if (left === 0) return;
      if (puff.life > 0) continue;
      left--;
      puff.life = 0.5 + Math.random() * 0.6;
      puff.mesh.position.copy(centre);
      puff.velocity.set((Math.random() - 0.5) * 6, Math.random() * 4, Math.random() * 2);
    }
  }

  private enter(scene: Scene, instant: boolean): void {
    this.set.setScene(scene, instant || this.still);
    this.sound.setScene(scene);
    const { winner } = this.view;

    if (scene === "title" || scene === "arena") {
      this.letters.clear();
      this.hits = [];
      this.fighters.forEach((fighter) => {
        fighter.reset("debate");
        fighter.mood = "angry";
      });
    }
    if (scene === "debate" || scene === "roast" || scene === "fight") {
      this.fighters.forEach((fighter) => {
        fighter.stance = STANCE[scene];
        fighter.mood = scene === "debate" ? "calm" : scene === "roast" ? "smug" : "angry";
      });
    }
    if (scene === "knockout") {
      this.hits = [];
      this.sound.knockout();
      this.fighters[winner === 0 ? 0 : 1].celebrate();
      const loser = this.fighters[winner === 0 ? 1 : 0];
      this.letters.burst(loser.headPosition(new THREE.Vector3()));
      loser.launch(this.still);
      this.slow = KNOCKOUT_MS / 1000;
      this.shake = this.still ? 0 : 1.4;
    }
    if (scene === "ending") {
      this.slow = 0;
      this.fighters.forEach((fighter) => {
        fighter.reset("sit");
        fighter.mood = "tired";
      });
      this.fighters[0].root.userData.seat = -2.95;
      this.fighters[1].root.userData.seat = -1.55;
    }
    if (instant || this.still || scene === "knockout" || scene === "ending" || scene === "title") this.cut();
  }

  private frameFor(scene: Scene): void {
    const shot = CAMERAS[scene];
    this.at.set(...shot.at);
    this.lookTarget.set(...shot.look);
    // Pull back until both fighters and the bars above them fit.
    const half = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const distance = Math.max(VISIBLE_HEIGHT / 2 / half, shot.width / 2 / (half * this.camera.aspect));
    if (scene === "knockout") {
      const side = this.view.winner === 0 ? 1 : -1;
      this.lookTarget.x = this.at.x = side * 0.3;
      const height = (distance + 3) * half * 2.3;
      this.set.frameKnockout(Math.max(height * this.camera.aspect, height * 1.6), side);
    }
    this.at.sub(this.lookTarget).setLength(distance).add(this.lookTarget);
  }

  private cut(): void {
    this.frameFor(this.view.scene);
    this.rest.copy(this.at);
    this.look.copy(this.lookTarget);
  }

  private resize(): void {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    if (!width || !height) return;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.cut();
  }

  /** A slow machine gets fewer pixels before it gets fewer frames. */
  private pace(seconds: number): void {
    this.slowFrames = seconds > 0.024 && seconds < 0.2 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 0.5);
    if (this.slowFrames > 40 && this.ratio > 0.75) {
      this.ratio = Math.max(0.75, this.ratio * 0.75);
      this.slowFrames = 0;
      this.resize();
    }
  }

  private tick = (now: number): void => {
    this.frame = requestAnimationFrame(this.tick);
    const real = this.last ? (now - this.last) / 1000 : 0;
    this.last = now;
    this.pace(real);
    const seconds = Math.min(real, 0.1);

    this.slow = Math.max(0, this.slow - seconds);
    let dt = seconds;
    if (this.freeze > 0) {
      this.freeze -= seconds;
      dt = seconds * 0.04;
    } else if (this.slow > 0) {
      dt = seconds * 0.26;
    }
    // Springs stay stable at any frame rate by never taking a long step.
    const steps = Math.max(1, Math.ceil(dt / 0.012));
    for (let i = 0; i < steps; i++) this.step(dt / steps);
    this.draw(seconds);
    this.renderer.render(this.scene, this.camera);
  };

  private step(dt: number): void {
    this.clock += dt;
    const due = this.hits.filter((hit) => hit.at <= this.clock);
    if (due.length) {
      this.hits = this.hits.filter((hit) => hit.at > this.clock);
      for (const hit of due) this.land(hit);
    }
    for (const fighter of this.fighters) {
      fighter.update(dt, this.still);
      const seat = fighter.root.userData.seat as number | undefined;
      if (this.view.scene === "ending" && seat !== undefined) fighter.root.position.set(seat, 0, -0.35);
    }
    this.scene.updateMatrixWorld();
    this.letters.update(dt, this.still);
    this.set.update(dt, this.still);
  }

  private draw(dt: number): void {
    this.flashLife -= dt;
    this.flash.visible = this.flashLife > 0;
    for (const puff of this.puffs) {
      puff.life -= dt;
      puff.mesh.visible = puff.life > 0;
      if (puff.life <= 0) continue;
      puff.velocity.multiplyScalar(Math.exp(-dt * 3));
      puff.velocity.y -= dt * 1.5;
      puff.mesh.position.addScaledVector(puff.velocity, dt);
      puff.mesh.rotation.z += dt * 5;
      puff.mesh.scale.setScalar(Math.min(1, puff.life * 3));
    }

    this.frameFor(this.view.scene);
    const ease = this.still ? 1 : 1 - Math.exp(-dt * 3.2);
    this.look.lerp(this.lookTarget, ease);
    this.rest.lerp(this.at, ease);
    this.punch *= Math.exp(-dt * 7);
    this.shake *= Math.exp(-dt * 8);

    const jolt = () => (Math.random() - 0.5) * this.shake;
    const sway = this.still ? 0 : Math.sin(this.clock * 0.5) * 0.14;
    this.camera.position.set(
      this.rest.x + sway + jolt() * 0.22,
      this.rest.y + jolt() * 0.18,
      this.rest.z - this.punch * 0.9,
    );
    this.camera.lookAt(this.look);
    this.camera.rotation.z += jolt() * 0.02;
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.letters.dispose();
    this.fighters.forEach((fighter) => fighter.dispose());
    this.renderer.dispose();
  }
}
