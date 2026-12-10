/**
 * Pure maths for the temporary rulers (#171): length, angle lock, tick spacing and snapping a ruler's start to a
 * bed edge. No React, MobX or DOM. Rulers are never saved.
 */

import { localToWorld, worldOutline, type BedPlacement, type Point } from "./gardenGeometry";
import { METRES_PER_INCH, type UnitSystem } from "./units";

export interface Ruler {
  id: number;
  start: Point;
  end: Point;
}

/** A ruler start within this many screen px of a bed edge jumps onto it. */
export const RULER_SNAP_PX = 10;
/** A press that moves less than this many screen px draws nothing. */
export const RULER_MIN_PX = 5;
/** Ticks are never closer than this many screen px. */
export const MIN_TICK_PX = 8;

export const rulerLength = (start: Point, end: Point): number => Math.hypot(end.x - start.x, end.y - start.y);

/** Locks the end point to a 0°, 45° or 90° direction from the start (nearest step), keeping the distance. */
export const lockAngle = (start: Point, end: Point): Point => {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  if (length === 0) return { ...end };
  const step = Math.PI / 4;
  const angle = Math.round(Math.atan2(dy, dx) / step) * step;
  const clean = (v: number) => (Math.abs(v) < 1e-12 ? 0 : v);
  return { x: start.x + clean(Math.cos(angle)) * length, y: start.y + clean(Math.sin(angle)) * length };
};

/** The ruler's direction in degrees, turned so that text along it is never upside down. */
export const uprightAngleDeg = (start: Point, end: Point): number => {
  let deg = (Math.atan2(end.y - start.y, end.x - start.x) * 180) / Math.PI;
  if (deg > 90) deg -= 180;
  else if (deg <= -90) deg += 180;
  return deg;
};

const INCH_LADDER = [1, 6, 12, 60, 120, 600, 1200, 6000, 12000, 60000, 120000, 600000, 1200000];
const METRE_LADDER = [0.01, 0.05, 0.1, 0.5, 1, 5, 10, 50, 100, 500, 1000, 5000];

/** Spacing of the small and the large ticks, in metres. `major` is a whole multiple of `minor`. */
export const tickPlan = (scale: number, system: UnitSystem): { minor: number; major: number } => {
  const ladder = system === "imperial" ? INCH_LADDER.map((i) => i * METRES_PER_INCH) : METRE_LADDER;
  let index = ladder.findIndex((step) => step * scale >= MIN_TICK_PX);
  if (index < 0) index = ladder.length - 1;
  const next = Math.min(index + 1, ladder.length - 1);
  return { minor: ladder[index], major: ladder[next] };
};

/** Tick positions along a ruler (distance from its start, in metres), excluding the two ends. */
export const rulerTicks = (length: number, plan: { minor: number; major: number }): Array<{ at: number; major: boolean }> => {
  const perMajor = Math.max(1, Math.round(plan.major / plan.minor));
  const ticks: Array<{ at: number; major: boolean }> = [];
  for (let i = 1; i * plan.minor < length - 1e-9 && i < 5000; i++) {
    ticks.push({ at: i * plan.minor, major: i % perMajor === 0 });
  }
  return ticks;
};

const nearestOnSegment = (p: Point, a: Point, b: Point): Point => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  const t = lenSq === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return { x: a.x + t * dx, y: a.y + t * dy };
};

/** The nearest point on a bed's edge, in world metres. */
export const nearestEdgePoint = (world: Point, bed: BedPlacement): Point => {
  if (bed.shape.kind === "circle") {
    const dx = world.x - bed.position.x;
    const dy = world.y - bed.position.y;
    const d = Math.hypot(dx, dy);
    const [ux, uy] = d === 0 ? [1, 0] : [dx / d, dy / d];
    return { x: bed.position.x + ux * bed.shape.radius, y: bed.position.y + uy * bed.shape.radius };
  }
  const outline = worldOutline(bed) ?? [];
  let best: Point | null = null;
  let bestD = Infinity;
  for (let i = 0; i < outline.length; i++) {
    const p = nearestOnSegment(world, outline[i], outline[(i + 1) % outline.length]);
    const d = Math.hypot(world.x - p.x, world.y - p.y);
    if (d < bestD) {
      best = p;
      bestD = d;
    }
  }
  return best ?? localToWorld({ x: 0, y: 0 }, bed);
};

/**
 * Where a ruler pressed at `world` starts: on the nearest bed edge when one is within `RULER_SNAP_PX` screen px
 * (inside or outside the bed), otherwise exactly where it was pressed.
 */
export const snapRulerStart = (
  world: Point,
  beds: BedPlacement[],
  scale: number,
  thresholdPx = RULER_SNAP_PX,
): { point: Point; snapped: boolean } => {
  let best: Point | null = null;
  let bestD = Infinity;
  for (const bed of beds) {
    const p = nearestEdgePoint(world, bed);
    const d = Math.hypot(world.x - p.x, world.y - p.y);
    if (d < bestD) {
      best = p;
      bestD = d;
    }
  }
  if (best && bestD * scale <= thresholdPx) return { point: best, snapped: true };
  return { point: world, snapped: false };
};

export type RulerEnd = "start" | "end";

/** Screen px between a ruler's centre and its rotation handle. */
export const ROTATE_HANDLE_PX = 28;

export const rulerMidpoint = (r: { start: Point; end: Point }): Point => ({ x: (r.start.x + r.end.x) / 2, y: (r.start.y + r.end.y) / 2 });

/** The ruler translated by `delta` (world metres); length and angle are unchanged. */
export const moveRuler = (r: Ruler, delta: Point): Ruler => ({
  ...r,
  start: { x: r.start.x + delta.x, y: r.start.y + delta.y },
  end: { x: r.end.x + delta.x, y: r.end.y + delta.y },
});

/**
 * Drags one end to `pointer`, leaving the other where it was. The dragged end snaps to a bed edge within
 * `RULER_SNAP_PX`, or, with `lock`, is locked to 0°/45°/90° from the fixed end instead.
 */
export const dragRulerEnd = (
  r: Ruler,
  which: RulerEnd,
  pointer: Point,
  beds: BedPlacement[],
  scale: number,
  lock = false,
): { ruler: Ruler; snapped: boolean } => {
  const fixed = which === "start" ? r.end : r.start;
  const { point, snapped } = lock ? { point: lockAngle(fixed, pointer), snapped: false } : snapRulerStart(pointer, beds, scale);
  return { ruler: which === "start" ? { ...r, start: point } : { ...r, end: point }, snapped };
};

/**
 * Rotates the ruler about its centre so its rotation handle (the point a quarter turn anticlockwise of the ruler's
 * direction, on screen) faces `pointer`. Length and centre are unchanged. With `lock` the direction snaps to 0°/45°/90°.
 */
export const rotateRuler = (r: Ruler, pointer: Point, lock = false): Ruler => {
  const c = rulerMidpoint(r);
  if (pointer.x === c.x && pointer.y === c.y) return r;
  const half = rulerLength(r.start, r.end) / 2;
  let angle = Math.atan2(pointer.y - c.y, pointer.x - c.x) + Math.PI / 2;
  if (lock) angle = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
  const clean = (v: number) => (Math.abs(v) < 1e-12 ? 0 : v);
  const dx = clean(Math.cos(angle)) * half;
  const dy = clean(Math.sin(angle)) * half;
  return { ...r, start: { x: c.x - dx, y: c.y - dy }, end: { x: c.x + dx, y: c.y + dy } };
};
