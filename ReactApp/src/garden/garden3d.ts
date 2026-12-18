/**
 * Prototype (garden-canvas-restyle): pure data for the 3D garden view. No three.js here, so it can be unit tested.
 *
 * Coordinates: the 2D plan's metres map straight onto the ground plane, plan x -> 3D x and plan y -> 3D z, with y up. A
 * bed's SVG `rotate(θ)` becomes a rotation of -θ about the y axis.
 *
 * Plants are built from a few unit primitives (sphere, cone, cylinder, leaf) arranged by a per-crop "model": each part
 * lists instances in a unit plant whose footprint is 1 across (scaled by the crop's spacing) and whose height is 1
 * (scaled by the crop's mature height). A `round` instance is scaled by the spacing on every axis, so fruit stays round on
 * a tall, narrow plant.
 */
import type { BedShape, Point } from "./gardenGeometry";
import { cropIconName, slug } from "./cropSprites";

export type Primitive = "sphere" | "cone" | "cylinder" | "leaf";

export interface PartInstance {
  /** Position in the unit plant: x, z across the footprint (-0.5..0.5), y up the height (0..1). */
  p: [number, number, number];
  /** Scale: x and z in footprints, y in heights (or footprints when `round`). */
  s: [number, number, number];
  /** Euler rotation in radians (XYZ). */
  r?: [number, number, number];
  round?: boolean;
}

export interface PlantPart {
  primitive: Primitive;
  colour: string;
  instances: PartInstance[];
}

export interface PlantModel {
  /** Mature height in metres. */
  height: number;
  parts: PlantPart[];
}

/** Frame and soil of a raised bed, in metres. */
export const BED_HEIGHT = 0.28;
export const SOIL_DROP = 0.04;
export const FRAME_THICKNESS = 0.05;

const ring = (count: number, f: (angle: number, i: number) => PartInstance): PartInstance[] =>
  Array.from({ length: count }, (_, i) => f((i / count) * Math.PI * 2, i));

/** Leaves around the stem, tilted out by `tilt`, centred at radius `radius` and height `y`. */
const leafRing = (count: number, radius: number, y: number, size: [number, number, number], tilt: number, offset = 0): PartInstance[] =>
  ring(count, (a) => ({
    p: [Math.sin(a + offset) * radius, y, Math.cos(a + offset) * radius],
    s: size,
    r: [tilt, a + offset, 0],
  }));

/** Thin blades rising from the base and leaning out by `lean`. */
const blades = (count: number, lean: number, width: number, length = 1): PartInstance[] =>
  ring(count, (a, i) => ({
    p: [0, 0, 0],
    s: [width, length * (0.8 + ((i * 37) % 10) / 50), width],
    r: [Math.cos(a) * lean, 0, -Math.sin(a) * lean],
  }));

/** Little round fruit dotted over a canopy. */
const fruitOn = (count: number, radius: number, yFrom: number, yTo: number, size: number): PartInstance[] =>
  ring(count, (a, i) => ({
    p: [Math.sin(a * 1.7 + i) * radius, yFrom + ((yTo - yFrom) * ((i * 5) % count)) / Math.max(1, count - 1), Math.cos(a * 1.7 + i) * radius],
    s: [size, size, size],
    round: true,
  }));

const G = { leaf: "#4f8f34", dark: "#2f6b26", bright: "#7cb342", blue: "#6f9e88", pale: "#c5e17a", sage: "#93ab86", allium: "#6ea85a" };

const bush = (height: number, foliage: string, fruit?: { colour: string; count: number; size: number }, stake = false): PlantModel => ({
  height,
  parts: [
    ...(stake ? [{ primitive: "cylinder" as const, colour: "#8d6e4a", instances: [{ p: [0.18, 0, 0.18] as [number, number, number], s: [0.03, 1.05, 0.03] as [number, number, number] }] }] : []),
    {
      primitive: "sphere",
      colour: foliage,
      instances: [
        { p: [0, 0.28, 0], s: [0.42, 0.3, 0.42] },
        { p: [0.1, 0.58, -0.06], s: [0.36, 0.28, 0.36] },
        { p: [-0.08, 0.82, 0.05], s: [0.26, 0.2, 0.26] },
      ],
    },
    ...(fruit ? [{ primitive: "sphere" as const, colour: fruit.colour, instances: fruitOn(fruit.count, 0.36, 0.2, 0.7, fruit.size) }] : []),
  ],
});

const rosette = (height: number, leaf: string, centre?: { colour: string; size: number }, count = 7): PlantModel => ({
  height,
  parts: [
    { primitive: "leaf", colour: leaf, instances: [...leafRing(count, 0.24, 0.35, [0.15, 0.35, 0.3], -0.9), ...leafRing(Math.max(3, count - 3), 0.12, 0.6, [0.11, 0.3, 0.2], -0.5, 0.4)] },
    ...(centre ? [{ primitive: "sphere" as const, colour: centre.colour, instances: [{ p: [0, 0.45, 0] as [number, number, number], s: [centre.size, centre.size, centre.size] as [number, number, number], round: true }] }] : []),
  ],
});

const straps = (height: number, leaf: string, bulb?: string): PlantModel => ({
  height,
  parts: [
    { primitive: "cone", colour: leaf, instances: blades(9, 0.32, 0.035) },
    ...(bulb ? [{ primitive: "sphere" as const, colour: bulb, instances: [{ p: [0, 0, 0] as [number, number, number], s: [0.16, 0.14, 0.16] as [number, number, number], round: true }] }] : []),
  ],
});

const feathery = (height: number, leaf: string, crown?: string): PlantModel => ({
  height,
  parts: [
    { primitive: "cylinder", colour: leaf, instances: blades(8, 0.45, 0.012, 0.85) },
    { primitive: "sphere", colour: leaf, instances: ring(8, (a) => ({ p: [Math.sin(a) * 0.3, 0.75, Math.cos(a) * 0.3], s: [0.14, 0.18, 0.14] })) },
    ...(crown ? [{ primitive: "sphere" as const, colour: crown, instances: [{ p: [0, 0, 0] as [number, number, number], s: [0.1, 0.06, 0.1] as [number, number, number], round: true }] }] : []),
  ],
});

const vine = (height: number, leaf: string, fruit: { colour: string; s: [number, number, number] }): PlantModel => ({
  height,
  parts: [
    { primitive: "leaf", colour: leaf, instances: [...leafRing(5, 0.28, 0.5, [0.28, 0.25, 0.26], -0.35), ...leafRing(3, 0.08, 0.85, [0.2, 0.2, 0.2], -0.2, 0.6)] },
    { primitive: "sphere", colour: fruit.colour, instances: [{ p: [0.22, 0.12, 0.18], s: fruit.s, r: [0, 0.6, Math.PI / 2], round: true }] },
    { primitive: "sphere", colour: "#f4c430", instances: [{ p: [-0.2, 0.75, -0.12], s: [0.06, 0.04, 0.06], round: true }] },
  ],
});

const tall = (height: number, leaf: string, top: { primitive: Primitive; colour: string; s: [number, number, number] }): PlantModel => ({
  height,
  parts: [
    { primitive: "cylinder", colour: "#7a9a3a", instances: [{ p: [0, 0, 0], s: [0.06, 1, 0.06] }] },
    {
      primitive: "leaf",
      colour: leaf,
      instances: ring(8, (a, i) => ({ p: [Math.sin(a) * 0.18, 0.15 + i * 0.09, Math.cos(a) * 0.18], s: [0.09, 0.025, 0.36], r: [0.5, a, 0] })),
    },
    { primitive: top.primitive, colour: top.colour, instances: [{ p: [0, 1, 0], s: top.s, round: true }] },
  ],
});

const climber = (height: number, leaf: string, flower: string): PlantModel => ({
  height,
  parts: [
    { primitive: "cylinder", colour: "#9c7a50", instances: [{ p: [0, 0, 0], s: [0.04, 1.05, 0.04] }] },
    {
      primitive: "sphere",
      colour: leaf,
      instances: Array.from({ length: 6 }, (_, i) => ({ p: [Math.sin(i * 2.1) * 0.1, 0.1 + i * 0.16, Math.cos(i * 2.1) * 0.1] as [number, number, number], s: [0.32, 0.12, 0.32] as [number, number, number] })),
    },
    { primitive: "sphere", colour: flower, instances: fruitOn(5, 0.25, 0.2, 0.9, 0.05) },
  ],
});

/** A 3D model for each sprite icon (see cropSprites), with a few per-crop overrides by name. */
const MODELS: Record<string, PlantModel> = {
  tomato: bush(1.3, G.dark, { colour: "#e0392b", count: 9, size: 0.09 }, true),
  pepper: bush(0.7, G.dark, { colour: "#e0392b", count: 5, size: 0.08 }),
  eggplant: bush(0.8, G.sage, { colour: "#5c2d82", count: 4, size: 0.1 }),
  solanaceae: bush(0.8, G.dark, { colour: "#f2f2ea", count: 6, size: 0.05 }),
  potato: bush(0.6, G.leaf, { colour: "#8e6bc2", count: 6, size: 0.04 }),
  generic: bush(0.5, G.leaf),
  lettuce: rosette(0.22, G.pale, { colour: "#e3f5a6", size: 0.16 }, 9),
  cabbage: rosette(0.35, G.blue, { colour: "#cfe59a", size: 0.26 }, 8),
  kale: rosette(0.6, "#4b7f69", undefined, 8),
  broccoli: rosette(0.6, G.blue, { colour: "#355e2b", size: 0.22 }),
  brassicaceae: rosette(0.45, G.blue),
  radish: rosette(0.2, G.leaf, { colour: "#c2185b", size: 0.12 }, 6),
  beet: rosette(0.35, G.dark, { colour: "#9c1f4f", size: 0.13 }, 6),
  amaranthaceae: rosette(0.45, G.dark, undefined, 7),
  strawberry: rosette(0.18, G.dark, { colour: "#e0392b", size: 0.08 }, 6),
  basil: rosette(0.45, G.bright, undefined, 8),
  lamiaceae: rosette(0.4, G.sage, undefined, 9),
  carrot: feathery(0.35, G.bright, "#f07f1d"),
  apiaceae: feathery(0.5, G.leaf),
  onion: straps(0.45, G.allium, "#efdcae"),
  garlic: straps(0.5, G.blue, "#ece6f2"),
  amaryllidaceae: straps(0.35, G.allium),
  corn: { ...straps(2.2, G.leaf), parts: [...straps(2.2, G.leaf).parts, { primitive: "cone", colour: "#d8b65a", instances: [{ p: [0, 0.95, 0], s: [0.05, 0.12, 0.05] }] }] },
  bean: bush(0.5, G.leaf, { colour: "#5d9f36", count: 5, size: 0.05 }),
  fabaceae: bush(0.6, G.dark, { colour: "#9b6fc9", count: 5, size: 0.04 }),
  pea: climber(1.2, G.bright, "#ffffff"),
  cucumber: vine(0.35, G.leaf, { colour: "#3f7f2c", s: [0.07, 0.25, 0.07] }),
  squash: vine(0.6, G.dark, { colour: "#f0c53a", s: [0.09, 0.26, 0.09] }),
  pumpkin: vine(0.5, G.dark, { colour: "#e67b1c", s: [0.24, 0.2, 0.24] }),
  cucurbitaceae: vine(0.45, G.leaf, { colour: "#e6c84a", s: [0.16, 0.16, 0.16] }),
  sunflower: tall(2.5, G.leaf, { primitive: "sphere", colour: "#f4c52b", s: [0.6, 0.12, 0.6] }),
};

const BY_NAME: Record<string, PlantModel> = {
  "pole-bean": climber(2, G.leaf, "#f2f2ea"),
  watermelon: vine(0.4, G.leaf, { colour: "#2f6b26", s: [0.3, 0.24, 0.24] }),
  cantaloupe: vine(0.4, G.leaf, { colour: "#d9b96a", s: [0.2, 0.18, 0.2] }),
  spinach: rosette(0.25, G.dark, undefined, 8),
  "swiss-chard": rosette(0.5, G.dark, undefined, 7),
  asparagus: feathery(1.2, G.bright),
  okra: bush(1.4, G.leaf, { colour: "#7cb342", count: 5, size: 0.05 }),
  "sweet-potato": vine(0.3, "#5f8f3a", { colour: "#a0522d", s: [0.08, 0.08, 0.08] }),
};

export const plantModel = (cropName: string | null | undefined): PlantModel =>
  BY_NAME[slug(cropName ?? "")] ?? MODELS[cropIconName(cropName)] ?? MODELS.generic;

/**
 * The outline of a bed shape as points, grown outward by `grow` metres (negative shrinks). Rectangles and circles are
 * exact; a polygon is offset edge by edge (mitred), which is exact for convex beds and close for gently concave ones.
 */
export const bedOutline = (shape: BedShape, grow = 0, segments = 64): Point[] => {
  switch (shape.kind) {
    case "rectangle": {
      const w = shape.width / 2 + grow;
      const l = shape.length / 2 + grow;
      return [{ x: -w, y: -l }, { x: w, y: -l }, { x: w, y: l }, { x: -w, y: l }];
    }
    case "circle": {
      const r = shape.radius + grow;
      return Array.from({ length: segments }, (_, i) => {
        const a = (i / segments) * Math.PI * 2;
        return { x: Math.cos(a) * r, y: Math.sin(a) * r };
      });
    }
    case "polygon":
      return offsetPolygon(shape.vertices, grow);
  }
};

const signedArea = (v: Point[]) => v.reduce((s, p, i) => s + p.x * v[(i + 1) % v.length].y - v[(i + 1) % v.length].x * p.y, 0) / 2;

/** Offsets a simple polygon outward by d (mitre joins, capped so spikes don't run away). */
export const offsetPolygon = (vertices: Point[], d: number): Point[] => {
  if (d === 0 || vertices.length < 3) return vertices.map((p) => ({ ...p }));
  const sign = signedArea(vertices) > 0 ? 1 : -1; // outward normal side depends on winding
  const n = vertices.length;
  return vertices.map((p, i) => {
    const prev = vertices[(i - 1 + n) % n];
    const next = vertices[(i + 1) % n];
    const e1 = norm({ x: p.x - prev.x, y: p.y - prev.y });
    const e2 = norm({ x: next.x - p.x, y: next.y - p.y });
    // Outward normals of the two edges.
    const n1 = { x: e1.y * sign, y: -e1.x * sign };
    const n2 = { x: e2.y * sign, y: -e2.x * sign };
    const bis = norm({ x: n1.x + n2.x, y: n1.y + n2.y });
    const cos = bis.x * n1.x + bis.y * n1.y;
    const len = d / Math.max(cos, 0.35);
    return { x: p.x + bis.x * len, y: p.y + bis.y * len };
  });
};

const norm = (v: Point): Point => {
  const l = Math.hypot(v.x, v.y) || 1;
  return { x: v.x / l, y: v.y / l };
};

/** A cheap repeatable 0..1 hash of a plant's position, for per-plant turn, size and colour variation. */
export const plantNoise = (x: number, y: number, k: number): number => {
  const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

// ---------- keyboard navigation (prototype) ----------

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Where the 3D camera is and the point it orbits and looks at. */
export interface CameraPose {
  position: Vec3;
  target: Vec3;
}

export interface CameraLimits {
  minDistance: number;
  maxDistance: number;
  /** Polar angle from straight down onto the target (0) towards the horizon, in radians. */
  minPolar: number;
  maxPolar: number;
}

/**
 * KeyboardEvent.code values that move the 3D camera. W/A/S/D are matched by physical position (code, not key), so they
 * sit in the same place on every keyboard layout (ZQSD on AZERTY).
 */
export const CAMERA_KEYS: ReadonlySet<string> = new Set([
  "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
  "KeyW", "KeyA", "KeyS", "KeyD",
  "Equal", "Minus", "NumpadAdd", "NumpadSubtract",
]);

/** Turn speed for Shift+Left/Right and tilt speed for Shift+Up/Down, in radians a second. */
export const CAMERA_TURN_SPEED = 1.4;
export const CAMERA_TILT_SPEED = 0.9;
/** Zoom: the distance shrinks or grows by e^(rate) each second. */
export const CAMERA_ZOOM_RATE = 1.2;
/** Panning covers this fraction of the camera's distance each second (so it feels the same zoomed in or out), but no less than the minimum. */
export const CAMERA_PAN_RATE = 0.8;
export const CAMERA_MIN_PAN_SPEED = 1.5;

const held = (keys: ReadonlySet<string>, ...codes: string[]) => (codes.some((c) => keys.has(c)) ? 1 : 0);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * One frame of keyboard camera movement, or null when no camera key is held.
 *
 * Up/Down (W/S) move forward and back along the ground in the direction the camera faces; Left/Right (A/D) slide sideways.
 * With Shift, Left/Right (A/D) turn the view around the target and Up/Down (W/S) tilt the camera higher or lower. +/- zoom
 * in and out. Moving
 * carries the target along, so the camera keeps its angle; turning, tilting and zooming keep the target where it is.
 */
export const stepCamera = (pose: CameraPose, keys: ReadonlySet<string>, dt: number, limits: CameraLimits): CameraPose | null => {
  const forward = held(keys, "ArrowUp", "KeyW") - held(keys, "ArrowDown", "KeyS");
  const side = held(keys, "ArrowRight", "KeyD") - held(keys, "ArrowLeft", "KeyA");
  const zoom = held(keys, "Equal", "NumpadAdd") - held(keys, "Minus", "NumpadSubtract");
  if (!forward && !side && !zoom) return null;
  const shift = held(keys, "ShiftLeft", "ShiftRight") === 1;

  const { position: p, target: t } = pose;
  const off = { x: p.x - t.x, y: p.y - t.y, z: p.z - t.z };
  let r = Math.hypot(off.x, off.y, off.z) || 1;
  let theta = Math.atan2(off.x, off.z); // azimuth around the vertical
  let phi = Math.acos(clamp(off.y / r, -1, 1)); // 0 = looking straight down
  const target = { ...t };

  if (shift) {
    theta -= side * CAMERA_TURN_SPEED * dt; // a smaller azimuth turns the view to the right
    phi -= forward * CAMERA_TILT_SPEED * dt; // Up raises the camera
  } else if (forward || side) {
    const speed = Math.max(CAMERA_MIN_PAN_SPEED, r * CAMERA_PAN_RATE) * dt;
    // Along the ground: forward points from the camera towards the target; right is forward turned a quarter clockwise.
    const f = { x: -Math.sin(theta), z: -Math.cos(theta) };
    const right = { x: Math.cos(theta), z: -Math.sin(theta) };
    target.x += (f.x * forward + right.x * side) * speed;
    target.z += (f.z * forward + right.z * side) * speed;
  }
  r = clamp(r * Math.exp(-zoom * CAMERA_ZOOM_RATE * dt), limits.minDistance, limits.maxDistance);
  phi = clamp(phi, limits.minPolar, limits.maxPolar);

  return {
    target,
    position: {
      x: target.x + r * Math.sin(phi) * Math.sin(theta),
      y: target.y + r * Math.cos(phi),
      z: target.z + r * Math.sin(phi) * Math.cos(theta),
    },
  };
};
