/**
 * Snapping for planting areas (#196). Points snap to the unit grid in bed-local coordinates, but a bed whose edge falls
 * between grid points (a rectangle of an odd number of steps, whose local origin is its centre; a circle; a slanted
 * polygon edge) could never be reached. So the bed's own outline is a snap target too: when the pointer is nearer to the
 * outline than to its grid point (or the grid point would land outside), the point snaps onto the outline instead.
 *
 * The server's inside-the-bed check has no tolerance for rectangle and circle beds and tests polygon edges exactly, so
 * outline points are computed to land on the inside of the boundary after rounding to a micrometre.
 */

import type { BedShape, Point } from "./gardenGeometry";
import { nearestEdge } from "./shapeEdit";
import { snapStepMetres, snapToStep, type UnitSystem } from "./units";

const round6 = (n: number) => Math.round(n * 1e6) / 1e6;
const trunc6 = (n: number) => Math.trunc(n * 1e6) / 1e6;
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
/** Smallest distance from a point inside a polygon to its boundary must exceed this for the point to count as safely inside. */
const SAFE_MARGIN = 1e-8;

const distToSegment = (p: Point, a: Point, b: Point): number => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};

const strictlyInside = (p: Point, poly: Point[]): boolean => {
  let inside = false;
  let min = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    min = Math.min(min, distToSegment(p, a, b));
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside && min > SAFE_MARGIN;
};

/** One coordinate of a rectangle bed: the edge (+-half) when it is nearer than the grid point, or the grid point is outside. */
const snapAxis = (raw: number, half: number, step: number, system: UnitSystem): number => {
  const grid = snapToStep(raw, system);
  const edge = Math.sign(raw || 1) * half;
  if (Math.abs(raw) - half > step / 2) return grid; // well past the edge: stays on the grid, so the draft is refused
  if (Math.abs(grid) > half + 1e-9 || Math.abs(raw - edge) < Math.abs(raw - grid)) return edge;
  return grid;
};

/** An on-outline point of a polygon, nudged inside by at most a micrometre so the server's exact check accepts it. */
const insidePolygonPoint = (p: Point, poly: Point[]): Point | null => {
  const candidates = [{ x: round6(p.x), y: round6(p.y) }];
  for (const fx of [Math.floor, Math.ceil]) {
    for (const fy of [Math.floor, Math.ceil]) candidates.push({ x: fx(p.x * 1e6) / 1e6, y: fy(p.y * 1e6) / 1e6 });
  }
  const ok = candidates.filter((c) => strictlyInside(c, poly));
  ok.sort((a, b) => dist(a, p) - dist(b, p));
  return ok[0] ?? null;
};

/** The point a pointer at bed-local `raw` places, for a bed of the given shape. */
export const snapPlantingPoint = (raw: Point, bed: BedShape, system: UnitSystem): Point => {
  const step = snapStepMetres(system);
  const grid = { x: snapToStep(raw.x, system), y: snapToStep(raw.y, system) };
  if (bed.kind === "rectangle") {
    return { x: snapAxis(raw.x, bed.width / 2, step, system), y: snapAxis(raw.y, bed.length / 2, step, system) };
  }
  if (bed.kind === "circle") {
    const r = Math.hypot(raw.x, raw.y);
    if (r < 1e-12 || Math.abs(r - bed.radius) > step / 2) return grid;
    const rim = { x: (raw.x * bed.radius) / r, y: (raw.y * bed.radius) / r };
    const gridOutside = Math.hypot(grid.x, grid.y) > bed.radius + 1e-9;
    if (!gridOutside && dist(raw, grid) <= dist(raw, rim)) return grid;
    return { x: trunc6(rim.x), y: trunc6(rim.y) };
  }
  // Polygon: a corner of the bed wins, then a point on an edge, else the grid.
  const poly = bed.vertices;
  const corner = poly.find((v) => dist(v, raw) < step / 2 && dist(v, raw) <= dist(grid, raw));
  if (corner) return { x: corner.x, y: corner.y };
  const edge = nearestEdge(poly, raw, step / 2);
  const gridInside = strictlyInside(grid, poly) || poly.some((v) => dist(v, grid) < 1e-9);
  if (edge && (!gridInside || dist(raw, edge.point) < dist(raw, grid))) {
    const safe = insidePolygonPoint(edge.point, poly);
    if (safe) return safe;
  }
  return grid;
};

/**
 * The bed-local offset for moving an area by a pointer drag of `raw`: grid steps, except that on a rectangle bed the area
 * can slide flush against an edge. `bounds` is the area's current extent in bed-local coordinates.
 */
export const snapPlantingMove = (
  raw: Point,
  bounds: { minX: number; maxX: number; minY: number; maxY: number },
  bed: BedShape,
  system: UnitSystem,
): Point => {
  const step = snapStepMetres(system);
  const axis = (d: number, lo: number, hi: number, half: number): number => {
    const grid = snapToStep(d, system);
    if (bed.kind !== "rectangle") return grid;
    const toHigh = half - hi; // delta that puts the high side flush
    const toLow = -half - lo;
    const clamped = Math.min(Math.max(grid, toLow), toHigh);
    if (toLow > toHigh) return grid; // the area is bigger than the bed
    const best = [grid, toLow, toHigh].filter((c) => c === grid || (Math.abs(c - d) <= step / 2 && Math.abs(c - d) < Math.abs(grid - d)));
    const pick = best.reduce((a, b) => (Math.abs(a - d) <= Math.abs(b - d) ? a : b));
    if (grid !== clamped && Math.abs(clamped - d) <= step / 2) return clamped;
    return pick;
  };
  const half = bed.kind === "rectangle" ? { x: bed.width / 2, y: bed.length / 2 } : { x: 0, y: 0 };
  return { x: axis(raw.x, bounds.minX, bounds.maxX, half.x), y: axis(raw.y, bounds.minY, bounds.maxY, half.y) };
};
