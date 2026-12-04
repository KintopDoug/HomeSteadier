/**
 * Pure maths for drawing a polygon bed one corner at a time: snapping a corner (optionally locking the edge's angle),
 * refusing corners that would make edges cross, and turning the finished outline into a bed draft. The server applies the
 * same self-intersection rule when saving (GardenBedValidator.SelfIntersects).
 */

import type { BedDraft } from "./drawing";
import type { Point } from "./gardenGeometry";
import { snapToStep, type UnitSystem } from "./units";

export const MIN_POLYGON_VERTICES = 3;
export const MAX_POLYGON_VERTICES = 50;

const EPS = 1e-9;
/** Shift locks the turn at each corner to a multiple of this angle (0, 45, 90 degrees...). */
const LOCK_STEP_RAD = Math.PI / 4;

/** Coordinates are kept to 6 decimals (a micrometre) so floating point noise never decides a crossing. */
const round6 = (n: number) => Math.round(n * 1e6) / 1e6;
const roundPoint = (p: Point): Point => ({ x: round6(p.x), y: round6(p.y) });

const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
const sign = (n: number) => (Math.abs(n) < EPS ? 0 : n > 0 ? 1 : -1);
const onSegment = (a: Point, b: Point, p: Point) =>
  Math.min(a.x, b.x) - EPS <= p.x && p.x <= Math.max(a.x, b.x) + EPS && Math.min(a.y, b.y) - EPS <= p.y && p.y <= Math.max(a.y, b.y) + EPS;

/** True when segments ab and cd share any point (touching and overlapping count). */
const segmentsIntersect = (a: Point, b: Point, c: Point, d: Point): boolean => {
  const d1 = sign(cross(a, b, c));
  const d2 = sign(cross(a, b, d));
  const d3 = sign(cross(c, d, a));
  const d4 = sign(cross(c, d, b));
  if (d1 * d2 < 0 && d3 * d4 < 0) return true;
  return (d1 === 0 && onSegment(a, b, c)) || (d2 === 0 && onSegment(a, b, d)) || (d3 === 0 && onSegment(c, d, a)) || (d4 === 0 && onSegment(c, d, b));
};

/** Two edges meeting at `s`, whose far ends `p` and `q` lie in the same direction, fold back over each other. */
const foldsBack = (s: Point, p: Point, q: Point) =>
  sign(cross(s, p, q)) === 0 && (p.x - s.x) * (q.x - s.x) + (p.y - s.y) * (q.y - s.y) >= 0;

/** True when the closed outline crosses or touches itself, or has a zero-length or folded-back edge. */
export const selfIntersects = (v: Point[]): boolean => {
  const n = v.length;
  for (let i = 0; i < n; i++) {
    const a = v[i];
    const b = v[(i + 1) % n];
    for (let j = i + 1; j < n; j++) {
      const c = v[j];
      const d = v[(j + 1) % n];
      const consecutive = j === i + 1 || (i === 0 && j === n - 1);
      if (consecutive) {
        const [s, p, q] = j === i + 1 ? [b, a, d] : [a, b, c];
        if (foldsBack(s, p, q)) return true;
      } else if (segmentsIntersect(a, b, c, d)) {
        return true;
      }
    }
  }
  return false;
};

/** Can `p` be the next corner after `placed` without the new edge touching an earlier one? */
export const canAddVertex = (placed: Point[], p: Point): boolean => {
  const n = placed.length;
  if (n >= MAX_POLYGON_VERTICES) return false;
  if (n === 0) return true;
  const last = placed[n - 1];
  if (Math.hypot(p.x - last.x, p.y - last.y) < EPS) return false;
  if (n >= 2 && foldsBack(last, placed[n - 2], p)) return false;
  // The edge last->p may touch only the previous edge, and only at `last`; every older edge is off limits.
  for (let i = 0; i + 2 < n; i++) {
    if (segmentsIntersect(last, p, placed[i], placed[i + 1])) return false;
  }
  return true;
};

/** Can the outline be closed back to its first corner? */
export const canClose = (placed: Point[]): boolean => placed.length >= MIN_POLYGON_VERTICES && !selfIntersects(placed);

/**
 * The corner a pointer at `world` would place. Each coordinate snaps to the unit step. With `shift`, the edge from the
 * last corner is locked to 0, 45 or 90 degrees (and so on) from the previous edge, and its length snaps to the step.
 */
export const nextPolygonPoint = (placed: Point[], world: Point, shift: boolean, system: UnitSystem): Point => {
  const n = placed.length;
  if (!shift || n === 0) return roundPoint({ x: snapToStep(world.x, system), y: snapToStep(world.y, system) });
  const last = placed[n - 1];
  const previousAngle = n >= 2 ? Math.atan2(last.y - placed[n - 2].y, last.x - placed[n - 2].x) : 0;
  const rawAngle = Math.atan2(world.y - last.y, world.x - last.x);
  const angle = previousAngle + Math.round((rawAngle - previousAngle) / LOCK_STEP_RAD) * LOCK_STEP_RAD;
  const length = snapToStep(Math.hypot(world.x - last.x, world.y - last.y), system);
  return roundPoint({ x: last.x + Math.cos(angle) * length, y: last.y + Math.sin(angle) * length });
};

/** Turns a finished outline (world metres) into a draft: vertices relative to the bounding-box origin, which is the position. */
export const polygonDraft = (world: Point[]): BedDraft => {
  const origin = { x: Math.min(...world.map((p) => p.x)), y: Math.min(...world.map((p) => p.y)) };
  return {
    shape: { kind: "polygon", vertices: world.map((p) => roundPoint({ x: p.x - origin.x, y: p.y - origin.y })) },
    position: roundPoint(origin),
  };
};
