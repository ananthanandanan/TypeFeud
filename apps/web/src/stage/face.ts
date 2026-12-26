/** The face: drawn on a small canvas, redrawn only when it changes. */

import * as THREE from "three";
import type { Face } from "./poses";
import { COLOR } from "./toon";

const WIDTH = 384;
const HEIGHT = 288;

export interface FaceState {
  face: Face;
  /** 0 fresh, 3 about to split */
  cracks: number;
  /** typing indicator: how many dots, 0 for a mouth */
  dots: number;
  blink: boolean;
  brows: "straight" | "raised";
}

const CRACKS: [number, number][][] = [
  [
    [330, 20],
    [306, 62],
    [324, 88],
    [300, 122],
  ],
  [
    [52, 268],
    [78, 232],
    [64, 206],
    [98, 176],
  ],
  [
    [212, 6],
    [196, 44],
    [222, 78],
    [186, 118],
    [214, 158],
    [178, 206],
  ],
];

export class FaceTexture {
  readonly texture: THREE.CanvasTexture;
  private readonly context: CanvasRenderingContext2D;
  private drawn = "";

  constructor() {
    const canvas = document.createElement("canvas");
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    this.context = canvas.getContext("2d")!;
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
  }

  draw(state: FaceState): void {
    const key = JSON.stringify(state);
    if (key === this.drawn) return;
    this.drawn = key;

    const g = this.context;
    g.clearRect(0, 0, WIDTH, HEIGHT);
    g.lineCap = "round";
    g.lineJoin = "round";

    g.fillStyle = "rgba(255,255,255,0.75)";
    g.beginPath();
    g.roundRect(26, 24, 62, 20, 10);
    g.roundRect(26, 54, 20, 26, 10);
    g.fill();

    g.fillStyle = COLOR.ink;
    g.strokeStyle = COLOR.ink;
    for (const side of [-1, 1]) this.eye(state, side);
    this.mouth(state);

    g.strokeStyle = COLOR.ink;
    for (const crack of CRACKS.slice(0, state.cracks)) {
      g.lineWidth = 7;
      g.beginPath();
      crack.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    }
    this.texture.needsUpdate = true;
  }

  private eye({ face, blink, brows }: FaceState, side: number): void {
    const g = this.context;
    const x = WIDTH / 2 + side * 62;
    const y = 134;
    g.lineWidth = 11;

    if (face === "out") {
      g.beginPath();
      g.moveTo(x - 18, y - 18);
      g.lineTo(x + 18, y + 18);
      g.moveTo(x + 18, y - 18);
      g.lineTo(x - 18, y + 18);
      g.stroke();
      return;
    }
    if (face === "hurt") {
      g.beginPath();
      g.moveTo(x + side * 20, y - 16);
      g.lineTo(x - side * 14, y);
      g.lineTo(x + side * 20, y + 16);
      g.stroke();
      return;
    }

    const lidded = face === "tired" || face === "smug";
    if (blink) {
      g.fillRect(x - 17, y - 4, 34, 8);
    } else {
      g.beginPath();
      g.ellipse(x, y, 15, lidded ? 13 : 24, 0, 0, Math.PI * 2);
      g.fill();
      if (lidded) g.fillRect(x - 22, y - 17, 44, 9);
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.arc(x + 5, y - (lidded ? 2 : 10), 5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = COLOR.ink;
    }

    // Brows carry the mood: inner ends drop when angry.
    const slope = face === "angry" || face === "shout" ? 16 : face === "tired" ? -8 : 2;
    const raise = brows === "raised" && side > 0 ? 20 : 0;
    g.lineWidth = 15;
    g.beginPath();
    g.moveTo(x - side * 27, y - 44 + slope - raise);
    g.lineTo(x + side * 27, y - 44 - slope / 2 - raise);
    g.stroke();
  }

  private mouth({ face, dots }: FaceState): void {
    const g = this.context;
    const x = WIDTH / 2;
    const y = 212;
    if (face === "shout") {
      g.beginPath();
      g.ellipse(x, y, 44, 34, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#e2566b";
      g.beginPath();
      g.ellipse(x, y + 18, 26, 13, 0, 0, Math.PI * 2);
      g.fill();
      return;
    }
    if (dots > 0) {
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.arc(x - 34 + i * 34, i === dots - 1 ? y - 8 : y, 10, 0, Math.PI * 2);
        g.fill();
      }
      return;
    }
    g.lineWidth = 10;
    g.beginPath();
    if (face === "hurt" || face === "out") {
      g.moveTo(x - 34, y + 6);
      g.quadraticCurveTo(x - 17, y - 16, x, y + 4);
      g.quadraticCurveTo(x + 17, y + 20, x + 34, y);
    } else if (face === "smug") {
      g.moveTo(x - 26, y + 2);
      g.quadraticCurveTo(x + 10, y + 16, x + 30, y - 12);
    } else if (face === "angry") {
      g.moveTo(x - 26, y + 8);
      g.quadraticCurveTo(x, y - 10, x + 26, y + 8);
    } else {
      g.moveTo(x - 20, y);
      g.lineTo(x + 20, y);
    }
    g.stroke();
  }
}
