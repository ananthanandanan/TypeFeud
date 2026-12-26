/** Every sound is synthesised, so there are no audio files to load or license. */

import type { Tier } from "@typefeud/game";
import type { Scene } from "./cues";

/** Eight steps of bass per scene, in semitones from A1. null rests. */
const LOOPS: Partial<
  Record<Scene, { bpm: number; bass: (number | null)[]; kick: number[]; hat: number[]; snare: number[] }>
> = {
  title: { bpm: 84, bass: [0, null, null, 0, null, null, 3, null], kick: [0], hat: [], snare: [] },
  debate: { bpm: 96, bass: [0, null, 0, null, 3, null, 5, null], kick: [0, 4], hat: [2, 6], snare: [] },
  roast: { bpm: 104, bass: [0, 0, null, 7, null, 5, 3, null], kick: [0, 3, 5], hat: [0, 2, 4, 6], snare: [4] },
  fight: { bpm: 138, bass: [0, 0, 12, 0, 3, 3, 10, 7], kick: [0, 2, 4, 6], hat: [1, 3, 5, 7], snare: [2, 6] },
  ending: { bpm: 72, bass: [0, null, 4, null, 7, null, 4, null], kick: [], hat: [], snare: [] },
};

export class Sound {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private scene: Scene = "title";
  private step = 0;
  private nextStep = 0;
  private timer = 0;

  constructor(private muted: boolean) {}

  /** Browsers only allow audio after a key or a click. */
  unlock = (): void => {
    if (!this.context) {
      const context = new AudioContext();
      this.context = context;
      this.master = context.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      const squash = context.createDynamicsCompressor();
      this.master.connect(squash).connect(context.destination);
      this.noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      this.nextStep = context.currentTime + 0.05;
      this.timer = window.setInterval(this.schedule, 60);
    }
    void this.context.resume();
  };

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.context) this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.context.currentTime, 0.02);
  }

  setScene(scene: Scene): void {
    this.scene = scene === "arena" ? "title" : scene;
    this.step = 0;
  }

  /** Books the next few steps ahead of the audio clock. */
  private schedule = (): void => {
    const context = this.context!;
    if (document.hidden) {
      this.nextStep = context.currentTime + 0.1;
      return;
    }
    while (this.nextStep < context.currentTime + 0.14) {
      const loop = LOOPS[this.scene];
      const length = 30 / (loop?.bpm ?? 96);
      const at = Math.max(this.nextStep, context.currentTime);
      if (loop) {
        const i = this.step % 8;
        const note = loop.bass[i];
        if (note != null) this.tone(at, 55 * 2 ** (note / 12), length * 0.9, 0.16, "triangle");
        if (loop.kick.includes(i)) this.tone(at, 120, 0.14, 0.3, "sine", 42);
        if (loop.hat.includes(i)) this.hiss(at, 0.035, 0.045, 8000);
        if (loop.snare.includes(i)) this.hiss(at, 0.12, 0.11, 1900);
      }
      this.step++;
      this.nextStep += length;
    }
  };

  private tone(at: number, from: number, length: number, level: number, type: OscillatorType, to = from): void {
    const context = this.context!;
    const source = context.createOscillator();
    const gain = context.createGain();
    source.type = type;
    source.frequency.setValueAtTime(from, at);
    source.frequency.exponentialRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(level, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    source.connect(gain).connect(this.master!);
    source.start(at);
    source.stop(at + length);
  }

  private hiss(at: number, length: number, level: number, frequency: number, to = frequency): void {
    const context = this.context!;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = this.noise;
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(frequency, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(level, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    source.connect(filter).connect(gain).connect(this.master!);
    source.start(at, Math.random() * 0.5, length);
  }

  key(wrong: boolean, own: boolean): void {
    if (!this.context) return;
    const at = this.context.currentTime;
    if (wrong) this.tone(at, 150, 0.1, own ? 0.2 : 0.05, "square", 90);
    else if (own) this.tone(at, 620 + Math.random() * 160, 0.045, 0.1, "triangle", 420);
  }

  whoosh(tier: Tier): void {
    if (!this.context) return;
    this.hiss(this.context.currentTime, tier === "haymaker" ? 0.3 : 0.14, 0.22, 400, 2400);
  }

  hit(tier: Tier): void {
    if (!this.context) return;
    const at = this.context.currentTime;
    const weight = tier === "haymaker" ? 1 : tier === "combo" ? 0.65 : 0.4;
    this.tone(at, 190, 0.12 + weight * 0.3, 0.55 * weight + 0.15, "sine", 34);
    this.hiss(at, 0.06 + weight * 0.16, 0.5 * weight + 0.12, 1400, 300);
  }

  crowd(): void {
    if (!this.context) return;
    this.hiss(this.context.currentTime + 0.1, 1.1, 0.16, 700, 1100);
  }

  knockout(): void {
    if (!this.context) return;
    const at = this.context.currentTime;
    this.tone(at, 260, 1.4, 0.8, "sine", 28);
    this.hiss(at, 0.9, 0.5, 2400, 160);
  }

  dispose(): void {
    window.clearInterval(this.timer);
    void this.context?.close();
  }
}
