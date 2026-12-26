/** The look: three flat light steps and an ink outline baked into each mesh. */

import * as THREE from "three";
import { mergeGeometries, mergeVertices, toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

export const COLOR = {
  ink: "#0b0d10",
  you: "#56b4e9",
  opponent: "#e69f00",
  momentum: "#f0e442",
  error: "#d55e00",
} as const;

const steps = new THREE.DataTexture(new Uint8Array([110, 212, 255]), 3, 1, THREE.RedFormat);
steps.minFilter = THREE.NearestFilter;
steps.magFilter = THREE.NearestFilter;
steps.needsUpdate = true;

/** One material for every inked mesh; colour lives in the vertices. */
export const toon = new THREE.MeshToonMaterial({
  vertexColors: true,
  gradientMap: steps,
  // The default casts from back faces, which for an inside-out shell is the
  // side facing the light: every body would sit in its own outline's shadow.
  shadowSide: THREE.FrontSide,
});

function paint(geometry: THREE.BufferGeometry, color: THREE.ColorRepresentation): THREE.BufferGeometry {
  const { r, g, b } = new THREE.Color(color);
  const count = geometry.getAttribute("position").count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function bare(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  for (const name of Object.keys(flat.attributes)) {
    if (name !== "position" && name !== "normal") flat.deleteAttribute(name);
  }
  flat.clearGroups();
  return flat;
}

/**
 * Colour a shape and wrap it in an inside-out black shell. Baking the shell
 * into the same geometry keeps a whole outlined part to a single draw call.
 */
export function ink(geometry: THREE.BufferGeometry, color: THREE.ColorRepresentation, line = 0.028) {
  const body = paint(bare(geometry), color);
  if (line === 0) return body;

  const welded = bare(geometry);
  welded.deleteAttribute("normal");
  const shell = mergeVertices(welded, 1e-3);
  shell.computeVertexNormals();
  const position = shell.getAttribute("position");
  const normal = shell.getAttribute("normal");
  for (let i = 0; i < position.count; i++) {
    position.setXYZ(
      i,
      position.getX(i) + normal.getX(i) * line,
      position.getY(i) + normal.getY(i) * line,
      position.getZ(i) + normal.getZ(i) * line,
    );
  }
  const index = shell.index!;
  for (let i = 0; i < index.count; i += 3) {
    const second = index.getX(i + 1);
    index.setX(i + 1, index.getX(i + 2));
    index.setX(i + 2, second);
  }
  return join([body, paint(shell.toNonIndexed(), COLOR.ink)]);
}

export function join(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts);
  if (!merged) throw new Error("stage: parts do not share attributes");
  return merged;
}

export function mesh(...parts: THREE.BufferGeometry[]): THREE.Mesh {
  const result = new THREE.Mesh(parts.length === 1 ? parts[0] : join(parts), toon);
  result.castShadow = true;
  result.receiveShadow = true;
  return result;
}

export interface Placement {
  at?: [number, number, number];
  turn?: [number, number, number];
  scale?: [number, number, number];
}

/** Move a geometry before inking, so outlines stay an even width when scaled. */
export function put<T extends THREE.BufferGeometry>(geometry: T, { at, turn, scale }: Placement): T {
  if (scale) geometry.scale(...scale);
  if (turn) {
    geometry.rotateX(turn[0]);
    geometry.rotateY(turn[1]);
    geometry.rotateZ(turn[2]);
  }
  if (at) geometry.translate(...at);
  return geometry;
}

export function extrude(shape: THREE.Shape | THREE.Shape[], depth: number, bevel: number, segments = 3) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: segments,
    curveSegments: 6,
  });
  geometry.translate(0, 0, -depth / 2);
  return toCreasedNormals(geometry, 0.7);
}
