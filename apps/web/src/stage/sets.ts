/**
 * One kitchen that comes apart. Every prop knows where it belongs in each
 * scene and travels there, so a scene change is the set rearranging itself
 * rather than a cut to a different place.
 */

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Scene } from "./cues";
import { signLetter } from "./letters";
import { COLOR, extrude, ink, mesh, put } from "./toon";

export type SetName = "kitchen" | "roast" | "fight" | "ending";

export const SET_FOR: Record<Scene, SetName> = {
  title: "kitchen",
  arena: "kitchen",
  debate: "kitchen",
  roast: "roast",
  fight: "fight",
  knockout: "fight",
  ending: "ending",
};

/** x, y, z, then optional turn about x, y, z, then optional scale. null is off stage. */
type Spot = [number, number, number, number?, number?, number?, number?] | null;

interface Prop {
  object: THREE.Object3D;
  spots: Record<SetName, Spot>;
  from: THREE.Vector3;
  fromTurn: THREE.Quaternion;
  fromScale: number;
  delay: number;
  floats: boolean;
}

interface Mood {
  sky: [string, string];
  key: string;
  keyPower: number;
  fill: string;
  ground: string;
  fillPower: number;
}

const MOODS: Record<SetName, Mood> = {
  kitchen: {
    sky: ["#0b1220", "#101b28"],
    key: "#ffd9a0",
    keyPower: 2.5,
    fill: "#7fb0c8",
    ground: "#3a2a38",
    fillPower: 1.5,
  },
  roast: {
    sky: ["#0c0718", "#1a0f2e"],
    key: "#ffe2b0",
    keyPower: 2.8,
    fill: "#8f7be0",
    ground: "#3b1d3a",
    fillPower: 1.2,
  },
  fight: {
    sky: ["#101c4a", "#d0206f"],
    key: "#ffd0e6",
    keyPower: 2.7,
    fill: "#7d8cff",
    ground: "#c02a78",
    fillPower: 1.7,
  },
  ending: {
    sky: ["#8fb4e6", "#ffc59a"],
    key: "#ffd2a6",
    keyPower: 3.0,
    fill: "#ffd9e4",
    ground: "#b98aa0",
    fillPower: 1.9,
  },
};

const TRAVEL = 1.15;

const box = (w: number, h: number, d: number, at: [number, number, number], color: string, r = 0.03) =>
  ink(put(new RoundedBoxGeometry(w, h, d, 2, r), { at }), color);
const disc = (r: number, d: number, at: [number, number, number], color: string, line = 0.02) =>
  ink(put(new THREE.CylinderGeometry(r, r, d, 24), { turn: [Math.PI / 2, 0, 0], at }), color, line);

/** Deterministic scatter, so the skyline is the same city every time. */
function sequence(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

function glow(color: string, w: number, h: number): THREE.Mesh {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color }));
}

function fridge(): THREE.Group {
  const group = new THREE.Group();
  group.add(
    mesh(
      box(1.35, 2.7, 1.0, [0, 1.35, 0], "#b9c7bd", 0.12),
      box(1.25, 0.05, 0.06, [0, 1.72, 0.5], "#6d7a76"),
      box(0.07, 0.5, 0.1, [-0.5, 2.1, 0.55], "#5d6966"),
      box(0.07, 0.8, 0.1, [-0.5, 1.15, 0.55], "#5d6966"),
      box(0.22, 0.28, 0.03, [0.15, 2.2, 0.53], "#f0e442"),
      box(0.26, 0.2, 0.03, [0.35, 1.35, 0.53], "#e2566b"),
      box(0.2, 0.26, 0.03, [0.05, 1.1, 0.53], "#f3ead8"),
    ),
  );
  return group;
}

function speakers(): THREE.Group {
  const group = new THREE.Group();
  const cone = (y: number, r: number) => [
    disc(r, 0.12, [0, y, 0.55], "#e8a33a"),
    disc(r * 0.78, 0.14, [0, y, 0.57], "#20262d"),
    disc(r * 0.3, 0.18, [0, y, 0.6], "#e8a33a"),
  ];
  group.add(
    mesh(
      box(1.5, 0.75, 0.9, [0, 3.1, 0], "#20262d", 0.06),
      ...cone(0.72, 0.5),
      ...cone(2.12, 0.42),
      ...cone(3.1, 0.28),
    ),
  );
  return group;
}

function counter(): THREE.Mesh {
  const parts = [box(3.4, 0.95, 0.9, [0, 0.47, 0], "#8d5a3b"), box(3.55, 0.12, 1.0, [0, 1.0, 0], "#d9c3a0")];
  for (let i = 0; i < 4; i++) {
    parts.push(box(0.72, 0.68, 0.05, [-1.24 + i * 0.83, 0.45, 0.46], "#a86e48"));
    parts.push(box(0.18, 0.05, 0.06, [-1.24 + i * 0.83, 0.68, 0.51], "#2a3038"));
  }
  parts.push(
    ink(put(new THREE.CylinderGeometry(0.2, 0.17, 0.28, 16), { at: [-1.1, 1.2, 0] }), "#7f8d99"),
    ink(put(new THREE.CylinderGeometry(0.12, 0.1, 0.24, 12), { at: [0.2, 1.18, 0.1] }), "#e2566b"),
    ink(put(new THREE.CylinderGeometry(0.1, 0.1, 0.36, 12), { at: [0.55, 1.24, -0.1] }), "#5fa777"),
    box(0.5, 0.32, 0.34, [1.15, 1.22, 0], "#c9d2da", 0.08),
  );
  return mesh(...parts);
}

function cupboard(): THREE.Mesh {
  const parts = [box(3.4, 1.05, 0.5, [0, 0, 0], "#7a4d33")];
  for (let i = 0; i < 4; i++) {
    parts.push(box(0.74, 0.85, 0.05, [-1.22 + i * 0.82, 0, 0.26], "#96603f"));
    parts.push(box(0.05, 0.18, 0.06, [-0.95 + i * 0.82, -0.2, 0.31], "#2a3038"));
  }
  return mesh(...parts);
}

function table(): THREE.Mesh {
  const leg = (x: number, z: number) => box(0.11, 0.8, 0.11, [x, 0.4, z], "#6d4127");
  const carton = (x: number, z: number) => [
    ink(
      put(new THREE.CylinderGeometry(0.19, 0.13, 0.28, 4), { turn: [0, Math.PI / 4, 0], at: [x, 1.05, z] }),
      "#f3ead8",
    ),
    ink(
      put(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6), { turn: [0.2, 0, 0.35], at: [x + 0.06, 1.28, z] }),
      "#b5563b",
      0.01,
    ),
  ];
  return mesh(
    box(2.3, 0.1, 1.0, [0, 0.86, 0], "#a2643c", 0.04),
    leg(-1, -0.38),
    leg(1, -0.38),
    leg(-1, 0.38),
    leg(1, 0.38),
    ...carton(-0.55, 0.05),
    ...carton(0.6, -0.05),
  );
}

function chair(): THREE.Mesh {
  const leg = (x: number, z: number) => box(0.07, 0.55, 0.07, [x, 0.27, z], "#8c3b32");
  return mesh(
    box(0.62, 0.08, 0.6, [0, 0.58, 0], "#b34c40", 0.03),
    leg(-0.25, -0.24),
    leg(0.25, -0.24),
    leg(-0.25, 0.24),
    leg(0.25, 0.24),
    box(0.07, 0.75, 0.07, [-0.25, 0.95, -0.26], "#8c3b32"),
    box(0.07, 0.75, 0.07, [0.25, 0.95, -0.26], "#8c3b32"),
    box(0.6, 0.3, 0.07, [0, 1.15, -0.26], "#b34c40", 0.03),
  );
}

function lamp(): THREE.Group {
  const group = new THREE.Group();
  group.add(
    mesh(
      ink(put(new THREE.CylinderGeometry(0.018, 0.018, 3, 6), { at: [0, 1.7, 0] }), "#20262d", 0),
      ink(put(new THREE.CylinderGeometry(0.12, 0.62, 0.34, 28), { at: [0, 0.1, 0] }), "#3d5a5c"),
    ),
  );
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 16, 12),
    new THREE.MeshBasicMaterial({ color: "#fff0b8" }),
  );
  bulb.position.y = -0.06;
  group.add(bulb);
  return group;
}

function wall(): THREE.Group {
  const group = new THREE.Group();
  const tiles: THREE.BufferGeometry[] = [box(17, 7, 0.3, [0, 3.5, 0], "#2f6168", 0.02)];
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 17; i++) {
      tiles.push(
        ink(
          put(new THREE.BoxGeometry(0.52, 0.3, 0.05), { at: [-4.7 + i * 0.56, 1.25 + row * 0.34, 0.16] }),
          "#5b949a",
          0,
        ),
      );
    }
  }
  group.add(mesh(...tiles));
  return group;
}

function window_(): THREE.Group {
  const group = new THREE.Group();
  const night = glow("#1c3a63", 1.7, 1.3);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), new THREE.MeshBasicMaterial({ color: "#fdf6d0" }));
  moon.position.set(0.45, 0.3, 0.01);
  group.add(
    night,
    moon,
    mesh(
      box(1.9, 0.12, 0.14, [0, 0.7, 0], "#d9c3a0"),
      box(1.9, 0.12, 0.2, [0, -0.7, 0], "#d9c3a0"),
      box(0.12, 1.4, 0.14, [-0.9, 0, 0], "#d9c3a0"),
      box(0.12, 1.4, 0.14, [0.9, 0, 0], "#d9c3a0"),
      box(0.07, 1.4, 0.08, [0, 0, 0], "#d9c3a0"),
    ),
  );
  return group;
}

/** The kitchen floor as laid, and the slab it breaks down to. */
function floor(): THREE.Mesh {
  const parts = [box(17, 0.3, 11, [0, -0.17, 1.9], "#3c2a35", 0.02)];
  for (let x = 0; x < 17; x++) {
    for (let z = 0; z < 11; z++) {
      const color = (x + z) % 2 ? "#6b4b52" : "#846062";
      parts.push(ink(put(new THREE.BoxGeometry(0.96, 0.04, 0.96), { at: [-8 + x, -0.02, -3.1 + z] }), color, 0));
    }
  }
  return mesh(...parts);
}

function slab(): THREE.Mesh {
  const next = sequence(77);
  const outline = new THREE.Shape();
  const points = 34;
  for (let i = 0; i < points; i++) {
    const angle = (i / points) * Math.PI * 2;
    const reach = 0.86 + next() * 0.2;
    const x = Math.cos(angle) * 5.5 * reach;
    const y = Math.sin(angle) * 2.5 * reach;
    if (i) outline.lineTo(x, y);
    else outline.moveTo(x, y);
  }
  const parts = [
    ink(put(extrude(outline, 0.55, 0.03, 1), { turn: [-Math.PI / 2, 0, 0], at: [0, -0.33, 0] }), "#6f5a72"),
  ];
  for (let x = -4; x <= 4; x++) {
    for (let z = -1; z <= 1; z++) {
      if (next() < 0.12) continue;
      const color = (x + z) % 2 ? "#a58d9c" : "#c4adb6";
      const tilt = next() < 0.2 ? 0.05 : 0;
      parts.push(
        ink(put(new THREE.BoxGeometry(0.94, 0.04, 0.94), { turn: [tilt, 0, tilt], at: [x, -0.005, z] }), color, 0.012),
      );
    }
  }
  for (let i = 0; i < 12; i++) {
    parts.push(
      ink(
        put(new THREE.DodecahedronGeometry(0.25 + next() * 0.5, 0), {
          at: [-4.2 + i * 0.76, -0.9 - next() * 0.7, next() * 1.6 - 0.6],
        }),
        "#57465c",
      ),
    );
  }
  return mesh(...parts);
}

function curtain(): THREE.Mesh {
  const folds: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    folds.push(
      ink(
        put(new THREE.CapsuleGeometry(0.24, 7, 4, 10), { at: [i * 0.36, 3.2, (i % 2) * 0.16] }),
        i % 2 ? "#8c2348" : "#a82d57",
      ),
    );
  }
  return mesh(...folds);
}

function beam(): THREE.Mesh {
  const geometry = new THREE.ConeGeometry(1.5, 7, 32, 1, true);
  geometry.translate(0, -3.5, 0);
  return new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({
      color: "#ffe6ad",
      transparent: true,
      opacity: 0.13,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
}

/** Bubble heads and lit phones: the group chat, in person. */
function crowd(): THREE.Group {
  const group = new THREE.Group();
  const next = sequence(1234);
  const shades = ["#0d0a17", "#1a1430", "#261c42"].map((color) => new THREE.MeshBasicMaterial({ color }));
  const phoneLight = new THREE.MeshBasicMaterial({ color: "#c9f1ff" });
  for (let i = 0; i < 19; i++) {
    const person = new THREE.Group();
    const dark = shades[i % shades.length]!;
    const w = 0.55 + next() * 0.2;
    const head = new THREE.Mesh(new RoundedBoxGeometry(w, 0.48, 0.2, 3, 0.1), dark);
    head.position.y = 0.5;
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.4, 4, 10), dark);
    body.position.y = -0.06;
    person.add(head, body);
    if (next() > 0.4) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.5, 4, 8), dark);
      arm.position.set(0.36, 0.42, 0);
      const phone = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.03), phoneLight);
      phone.position.set(0.36, 0.82, 0.02);
      person.add(arm, phone);
    }
    person.position.set(-6.8 + i * 0.76 + next() * 0.2, next() * 0.16, next() * 0.5);
    person.userData.phase = next() * 6;
    group.add(person);
  }
  return group;
}

function city(): THREE.Group {
  const group = new THREE.Group();
  const next = sequence(4242);
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 128;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#141a3c";
  g.fillRect(0, 0, 64, 128);
  const lights = ["#ff5fa8", "#58d8ff", "#ffe27a", "#2a3470", "#2a3470", "#2a3470"];
  for (let y = 4; y < 126; y += 9) {
    for (let x = 5; x < 60; x += 10) {
      g.fillStyle = lights[Math.floor(next() * lights.length)]!;
      g.fillRect(x, y, 6, 5);
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;
  const towers = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ map }), 90);
  const place = new THREE.Matrix4();
  for (let i = 0; i < 90; i++) {
    const depth = -12 - next() * 34;
    const height = 7 + next() * 13;
    const spread = 14 - depth * 0.62;
    place.compose(
      new THREE.Vector3((next() * 2 - 1) * spread, -15 + height / 2, depth),
      new THREE.Quaternion(),
      new THREE.Vector3(2 + next() * 2.4, height, 2 + next() * 2),
    );
    towers.setMatrixAt(i, place);
  }
  group.add(towers);
  return group;
}

/** The kitchen wall after the fight went through it. */
function brokenWall(): THREE.Mesh {
  const next = sequence(909);
  const shape = new THREE.Shape();
  shape.moveTo(-9, -0.2);
  shape.lineTo(9, -0.2);
  shape.lineTo(9, 7);
  shape.lineTo(-9, 7);
  const hole = new THREE.Path();
  for (let i = 0; i < 26; i++) {
    const angle = (i / 26) * Math.PI * 2;
    const reach = 0.84 + next() * 0.3;
    const x = 0.9 + Math.cos(angle) * 2.6 * reach;
    const y = 2.5 + Math.sin(angle) * 1.75 * reach;
    if (i) hole.lineTo(x, y);
    else hole.moveTo(x, y);
  }
  shape.holes.push(hole);
  return mesh(ink(extrude(shape, 0.35, 0.02, 1), "#a9786f"));
}

export class SetStage {
  readonly group = new THREE.Group();
  readonly key = new THREE.DirectionalLight("#ffffff", 2.5);
  readonly fill = new THREE.HemisphereLight("#ffffff", "#444444", 1.5);
  private readonly rim = new THREE.DirectionalLight("#bcd8ff", 1.5);
  private readonly props: Prop[] = [];
  private readonly sky: THREE.ShaderMaterial;
  private readonly lampObject = lamp();
  private readonly crowdObject = crowd();
  private readonly beams = [beam(), beam()];
  private readonly sign = new THREE.Group();
  private readonly backdrop: THREE.Mesh;
  private current: SetName = "kitchen";
  private elapsed = TRAVEL * 2;
  private time = 0;
  private cheer = 0;
  private readonly turn = new THREE.Quaternion();
  private readonly euler = new THREE.Euler();
  private readonly to = new THREE.Vector3();
  private readonly color = new THREE.Color();

  constructor(shadowSize: number) {
    this.key.position.set(-3.5, 8, 6.5);
    this.key.castShadow = true;
    this.key.shadow.mapSize.setScalar(shadowSize);
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.03;
    Object.assign(this.key.shadow.camera, { left: -7, right: 7, top: 6, bottom: -4, near: 1, far: 22 });
    this.rim.position.set(2, 4, -7);
    this.group.add(this.key, this.fill, this.rim);

    this.sky = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        high: { value: new THREE.Color() },
        low: { value: new THREE.Color() },
        time: { value: 0 },
        storm: { value: 0 },
      },
      vertexShader:
        "varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: `
        varying vec3 p; uniform vec3 high; uniform vec3 low; uniform float time; uniform float storm;
        float bump(vec2 q){ return sin(q.x*1.7+sin(q.y*2.3+time*.15))*sin(q.y*3.1-q.x*.6+time*.1); }
        void main(){
          vec3 d = normalize(p);
          float h = clamp(d.y*2.4+.42, 0., 1.);
          float cloud = bump(d.xy*vec2(5.,9.))*.5 + bump(d.xy*vec2(11.,19.)+3.)*.25;
          h = clamp(h + cloud*storm*.45, 0., 1.);
          h = mix(h, floor(h*7.)/7., .75);
          gl_FragColor = vec4(mix(low, high, h), 1.);
          #include <colorspace_fragment>
        }`,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(70, 32, 20), this.sky);
    this.group.add(dome);

    this.backdrop = this.knockoutBackdrop();
    this.build();
    this.applyMood("kitchen", 1);
    this.go("kitchen", true);
  }

  private add(object: THREE.Object3D, spots: Record<SetName, Spot>, floats = false): void {
    this.props.push({
      object,
      spots,
      from: new THREE.Vector3(),
      fromTurn: new THREE.Quaternion(),
      fromScale: 1,
      delay: (this.props.length * 0.37) % 0.45,
      floats,
    });
    this.group.add(object);
  }

  private build(): void {
    const k = signLetter("k", COLOR.momentum);
    const dot = signLetter(".", COLOR.momentum);
    k.scale.setScalar(2.5);
    dot.scale.setScalar(2.5);
    k.position.set(-0.25, 0.92, 0);
    dot.position.set(0.95, 0.92, 0);
    this.sign.add(k, dot);
    this.sign.position.set(0, 0, 0.7);
    this.group.add(this.sign);

    this.add(floor(), { kitchen: [0, 0, 0], roast: [0, 0, 0], fight: null, ending: [0, 0, 0] });
    this.add(slab(), { kitchen: null, roast: null, fight: [0, 0, 0], ending: null });
    this.add(wall(), { kitchen: [0, 0, -3.4], roast: null, fight: null, ending: null });
    this.add(brokenWall(), { kitchen: null, roast: null, fight: null, ending: [0, 0, -3.4] });
    this.add(window_(), { kitchen: [-0.2, 3.0, -3.15], roast: null, fight: null, ending: null });
    this.add(
      cupboard(),
      { kitchen: [-3.9, 3.35, -3], roast: [-6.6, 3.4, -5.5], fight: [-7, 3.6, -7, 0.4, 0.5, 0.6], ending: null },
      true,
    );
    this.add(counter(), {
      kitchen: [-3.7, 0, -2.75],
      roast: [-6.6, 0, -4.6],
      fight: [-1.9, 0, -2.0, 0, 0.12, -0.05, 0.8],
      ending: [5.4, 0, -2.6, 0, -0.2, 0.06],
    });
    this.add(fridge(), {
      kitchen: [3.7, 0, -2.6, 0, -0.12, 0],
      roast: [0, 0, -2.6],
      fight: [2.6, 0, -2.1, 0, -0.35, 0.16, 0.85],
      ending: [-3.0, 0, -1.6, 0, 0.1, 0.03],
    });
    this.add(speakers(), { kitchen: null, roast: [0, 0, -2.6], fight: null, ending: null });
    this.add(
      table(),
      {
        kitchen: [0, 0, -1.1],
        roast: null,
        fight: [6.3, 1.6, -4, 0.5, 0.4, 0.9],
        ending: [3.6, 0.42, -1.4, 0.2, 0.4, 1.25],
      },
      true,
    );
    this.add(
      chair(),
      {
        kitchen: [-1.0, 0, -1.9, 0, 0.3, 0],
        roast: null,
        fight: [-5.4, 1.4, -1.6, 0.5, 0.6, 0.8],
        ending: [1.9, 0.3, -2, 1.5, 0.3, 0.2],
      },
      true,
    );
    this.add(
      chair(),
      { kitchen: [1.1, 0, -1.9, 0, -0.3, 0], roast: null, fight: [4.6, 3.4, -4, 2.2, 0.2, 0.7], ending: null },
      true,
    );
    this.add(this.lampObject, { kitchen: [0, 4.15, -0.9], roast: null, fight: null, ending: null });
    this.add(curtain(), { kitchen: null, roast: [-6.4, -0.1, -1.4], fight: null, ending: null });
    this.add(curtain(), { kitchen: null, roast: [4.6, -0.1, -1.4], fight: null, ending: null });
    this.add(this.beams[0]!, { kitchen: null, roast: [-4.4, 6.4, -0.8, 0, 0, 0.27], fight: null, ending: null });
    this.add(this.beams[1]!, { kitchen: null, roast: [4.4, 6.4, -0.8, 0, 0, -0.27], fight: null, ending: null });
    this.add(this.crowdObject, { kitchen: null, roast: [0, 0.02, 3.2, 0, 0, 0, 0.72], fight: null, ending: null });
    this.add(city(), { kitchen: null, roast: null, fight: [0, 0, 0], ending: null });
    const sun = new THREE.Mesh(new THREE.CircleGeometry(2.2, 40), new THREE.MeshBasicMaterial({ color: "#fff3c9" }));
    this.add(sun, { kitchen: null, roast: null, fight: null, ending: [1.2, 3.1, -22] });

    for (const beamObject of this.beams) beamObject.castShadow = false;
  }

  private knockoutBackdrop(): THREE.Mesh {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 640;
    const g = canvas.getContext("2d")!;
    g.fillStyle = "#f7ecb4";
    g.fillRect(0, 0, 1024, 640);
    const next = sequence(31);
    g.fillStyle = "#d8c878";
    for (let y = 0; y < 640; y += 14) {
      for (let x = (y / 14) % 2 ? 7 : 0; x < 1024; x += 14) {
        const reach = Math.hypot(x - 600, y - 300) / 620;
        g.beginPath();
        g.arc(x, y, Math.max(0, reach - 0.35) * 8, 0, 7);
        g.fill();
      }
    }
    g.fillStyle = "#1b1d22";
    for (let i = 0; i < 90; i++) {
      const angle = (i / 90) * Math.PI * 2 + next() * 0.05;
      const start = 330 + next() * 210;
      const half = 0.004 + next() * 0.012;
      g.beginPath();
      g.moveTo(600 + Math.cos(angle) * start, 300 + Math.sin(angle) * start);
      g.lineTo(600 + Math.cos(angle - half) * 1200, 300 + Math.sin(angle - half) * 1200);
      g.lineTo(600 + Math.cos(angle + half) * 1200, 300 + Math.sin(angle + half) * 1200);
      g.fill();
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 0.625),
      new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }),
    );
    plane.position.set(0, 2.2, -3);
    plane.visible = false;
    return plane;
  }

  get extras(): THREE.Object3D {
    return this.backdrop;
  }

  setScene(scene: Scene, instant: boolean): void {
    const knockout = scene === "knockout";
    this.backdrop.visible = knockout;
    // The knockout is a drawing, not a place: only the lights stay.
    for (const { object } of this.props) object.userData.hidden = knockout;
    this.sign.visible = scene === "title" || scene === "arena";
    this.go(SET_FOR[scene], instant || scene === "ending" || scene === "title" || scene === "arena");
  }

  /** Fill the shot, with the lines bursting from the side that was hit. */
  frameKnockout(width: number, side: number): void {
    this.backdrop.scale.set(width * side, width, 1);
    this.backdrop.position.x = side * 0.3;
  }

  applause(): void {
    this.cheer = 1;
  }

  private go(name: SetName, instant: boolean): void {
    for (const prop of this.props) {
      prop.from.copy(prop.object.position);
      prop.fromTurn.copy(prop.object.quaternion);
      prop.fromScale = prop.object.scale.x;
      if (!prop.spots[this.current]) this.offstage(prop, name);
    }
    this.current = name;
    this.elapsed = instant ? TRAVEL * 2 : 0;
  }

  /** Something arriving starts below the floor, grown from nothing. */
  private offstage(prop: Prop, name: SetName): void {
    const spot = prop.spots[name];
    if (!spot) return;
    prop.from.set(spot[0], spot[1] - 5, spot[2]);
    prop.fromScale = 0.01;
    prop.fromTurn.setFromEuler(this.euler.set(spot[3] ?? 0, spot[4] ?? 0, spot[5] ?? 0));
  }

  private applyMood(name: SetName, amount: number): void {
    const mood = MOODS[name];
    this.key.color.lerp(this.color.set(mood.key), amount);
    this.key.intensity += (mood.keyPower - this.key.intensity) * amount;
    this.fill.color.lerp(this.color.set(mood.fill), amount);
    this.fill.groundColor.lerp(this.color.set(mood.ground), amount);
    this.fill.intensity += (mood.fillPower - this.fill.intensity) * amount;
    const { high, low, storm } = this.sky.uniforms;
    (high!.value as THREE.Color).lerp(this.color.set(mood.sky[0]), amount);
    (low!.value as THREE.Color).lerp(this.color.set(mood.sky[1]), amount);
    storm!.value += ((name === "fight" ? 1 : 0) - storm!.value) * amount;
  }

  update(dt: number, still: boolean): void {
    this.elapsed += dt;
    if (!still) this.time += dt;
    this.cheer *= Math.exp(-dt * 1.4);
    this.sky.uniforms.time!.value = this.time;
    this.applyMood(this.current, this.elapsed > TRAVEL * 1.5 ? 1 : 1 - Math.exp(-dt * 4));

    this.props.forEach((prop, index) => {
      const { object } = prop;
      const spot = prop.spots[this.current];
      const t = Math.min(1, Math.max(0, (this.elapsed - prop.delay) / TRAVEL));
      const eased = 1 - (1 - t) ** 3;
      if (spot) {
        this.to.set(spot[0], spot[1], spot[2]);
        this.turn.setFromEuler(this.euler.set(spot[3] ?? 0, spot[4] ?? 0, spot[5] ?? 0));
        object.position.lerpVectors(prop.from, this.to, eased);
        object.quaternion.slerpQuaternions(prop.fromTurn, this.turn, eased);
        object.scale.setScalar(prop.fromScale + ((spot[6] ?? 1) - prop.fromScale) * eased);
        if (prop.floats && this.current === "fight") {
          object.position.y += Math.sin(this.time * 0.7 + index * 2) * 0.18 * eased;
          object.rotation.z += Math.sin(this.time * 0.4 + index) * 0.12 * eased;
        }
      } else {
        // Leaving: it tips and falls out of the world.
        object.position.set(prop.from.x, prop.from.y - t * t * 13, prop.from.z);
        object.rotation.z += dt * t * (index % 2 ? 0.9 : -0.9);
      }
      object.visible = !object.userData.hidden && (spot !== null || t < 1);
    });

    if (this.sign.visible) this.sign.rotation.y = Math.sin(this.time * 0.8) * 0.12;
    if (this.lampObject.visible && this.current === "kitchen")
      this.lampObject.rotation.z = Math.sin(this.time * 1.1) * 0.05;
    if (this.crowdObject.visible) {
      for (const person of this.crowdObject.children) {
        const phase = person.userData.phase as number;
        person.children[0]!.position.y =
          0.5 + Math.abs(Math.sin(this.time * (2.2 + this.cheer * 6) + phase)) * (0.05 + this.cheer * 0.2);
      }
    }
    this.beams.forEach((item, i) => {
      if (item.visible && this.current === "roast") item.rotation.z += Math.sin(this.time * 0.9 + i * 2) * 0.05;
    });
  }
}
