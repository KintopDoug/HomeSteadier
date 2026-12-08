/**
 * Pure geometry and zoom maths for the garden canvas. No React, MobX or DOM, so later stories
 * (drawing, moving, editing) can reuse it.
 *
 * Units: world coordinates are metres (as stored by the API), x to the right, y down. Rotation is
 * in degrees, clockwise on screen. A bed's position is the world point its local origin sits at:
 * rectangles and circles are centred on it, polygon vertices are offsets from it.
 */

import { METRES_PER_INCH } from "./units";

export interface Point {
  x: number;
  y: number;
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface Viewport {
  /** Pixels per metre. */
  scale: number;
  /** Screen position (px) of world origin. */
  offsetX: number;
  offsetY: number;
}

export type BedShape =
  | { kind: "rectangle"; width: number; length: number }
  | { kind: "circle"; radius: number }
  | { kind: "polygon"; vertices: Point[] };

export interface BedPlacement {
  shape: BedShape;
  position: Point;
  rotationDeg: number;
}

export const PX_PER_INCH_AT_MAX_ZOOM = 40;
/** Maximum zoom: 1 inch spans 40 px. */
export const MAX_SCALE = PX_PER_INCH_AT_MAX_ZOOM / METRES_PER_INCH;
/** Minimum zoom: 20 px per metre, so a 100 m garden still fits in 2000 px with room to spare. */
export const MIN_SCALE = 20;
export const ZOOM_STEP = 1.25;
export const FIT_PADDING_PX = 48;

export const toNumber = (value: string | number | null | undefined, fallback = 0): number => {
  const n = typeof value === "number" ? value : value == null ? NaN : Number(value);
  return Number.isFinite(n) ? n : fallback;
};

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
export const clampScale = (scale: number) => clamp(scale, MIN_SCALE, MAX_SCALE);

export const rotatePoint = (p: Point, degrees: number): Point => {
  const rad = (degrees * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return { x: p.x * cos - p.y * sin, y: p.x * sin + p.y * cos };
};

/** Bed-local point -> world point. */
export const localToWorld = (p: Point, bed: Pick<BedPlacement, "position" | "rotationDeg">): Point => {
  const r = rotatePoint(p, bed.rotationDeg);
  return { x: r.x + bed.position.x, y: r.y + bed.position.y };
};

/** World point -> bed-local point. */
export const worldToLocal = (p: Point, bed: Pick<BedPlacement, "position" | "rotationDeg">): Point =>
  rotatePoint({ x: p.x - bed.position.x, y: p.y - bed.position.y }, -bed.rotationDeg);

export const worldToScreen = (p: Point, v: Viewport): Point => ({
  x: p.x * v.scale + v.offsetX,
  y: p.y * v.scale + v.offsetY,
});

export const screenToWorld = (p: Point, v: Viewport): Point => ({
  x: (p.x - v.offsetX) / v.scale,
  y: (p.y - v.offsetY) / v.scale,
});

/** Local-space outline points of a shape. Circles have none here (bedBounds handles them from the radius). */
export const localExtents = (shape: BedShape): Point[] => {
  switch (shape.kind) {
    case "rectangle": {
      const hw = shape.width / 2;
      const hl = shape.length / 2;
      return [
        { x: -hw, y: -hl },
        { x: hw, y: -hl },
        { x: hw, y: hl },
        { x: -hw, y: hl },
      ];
    }
    case "circle":
      return [];
    case "polygon":
      return shape.vertices;
  }
};

/** Length (metres) of each polygon side, in vertex order, including the closing side. Rotation and position do not change lengths. */
export const polygonEdgeLengths = (vertices: Point[]): number[] =>
  vertices.length < 2 ? [] : vertices.map((a, i) => {
    const b = vertices[(i + 1) % vertices.length];
    return Math.hypot(b.x - a.x, b.y - a.y);
  });

/** World-space axis-aligned bounds of a bed, rotation included. */
export const bedBounds = (bed: BedPlacement): Bounds => {
  if (bed.shape.kind === "circle") {
    const r = bed.shape.radius;
    return {
      minX: bed.position.x - r,
      minY: bed.position.y - r,
      maxX: bed.position.x + r,
      maxY: bed.position.y + r,
    };
  }
  const pts = localExtents(bed.shape).map((p) => localToWorld(p, bed));
  if (pts.length === 0) {
    return { minX: bed.position.x, minY: bed.position.y, maxX: bed.position.x, maxY: bed.position.y };
  }
  return {
    minX: Math.min(...pts.map((p) => p.x)),
    minY: Math.min(...pts.map((p) => p.y)),
    maxX: Math.max(...pts.map((p) => p.x)),
    maxY: Math.max(...pts.map((p) => p.y)),
  };
};

export const unionBounds = (list: Bounds[]): Bounds | null => {
  if (list.length === 0) return null;
  return {
    minX: Math.min(...list.map((b) => b.minX)),
    minY: Math.min(...list.map((b) => b.minY)),
    maxX: Math.max(...list.map((b) => b.maxX)),
    maxY: Math.max(...list.map((b) => b.maxY)),
  };
};

/** Zooms by `factor` keeping the world point under `anchor` (screen px) fixed. */
export const zoomAt = (v: Viewport, factor: number, anchor: Point): Viewport => {
  const scale = clampScale(v.scale * factor);
  const world = screenToWorld(anchor, v);
  return { scale, offsetX: anchor.x - world.x * scale, offsetY: anchor.y - world.y * scale };
};

export const panBy = (v: Viewport, dx: number, dy: number): Viewport => ({
  ...v,
  offsetX: v.offsetX + dx,
  offsetY: v.offsetY + dy,
});

/**
 * Viewport that frames `bounds` centred in a screen of `width` x `height` px with `padding` px
 * around it. A degenerate (zero-size) box still gets a sensible scale because of the clamp.
 * The scale is also capped at `maxScale` so a single small bed isn't zoomed absurdly far.
 */
export const fitBounds = (
  bounds: Bounds,
  width: number,
  height: number,
  padding = FIT_PADDING_PX,
  maxScale = MAX_SCALE,
): Viewport => {
  const w = Math.max(bounds.maxX - bounds.minX, 1e-6);
  const h = Math.max(bounds.maxY - bounds.minY, 1e-6);
  const availW = Math.max(width - 2 * padding, 1);
  const availH = Math.max(height - 2 * padding, 1);
  const scale = clamp(Math.min(availW / w, availH / h), MIN_SCALE, Math.min(maxScale, MAX_SCALE));
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;
  return { scale, offsetX: width / 2 - cx * scale, offsetY: height / 2 - cy * scale };
};

/** Zoom as a percentage, where 100% is real size on a 96 dpi screen (96 px per inch). */
export const zoomPercent = (scale: number) => {
  const pct = ((scale * METRES_PER_INCH) / 96) * 100;
  return pct < 10 ? Math.round(pct * 10) / 10 : Math.round(pct);
};

// ---- overlap ----

/** Distances/areas below this (metres) count as touching, not overlapping. */
const OVERLAP_EPSILON = 1e-9;

/** World-space outline of a polygon or rectangle bed (null for a circle). */
export const worldOutline = (bed: BedPlacement): Point[] | null =>
  bed.shape.kind === "circle" ? null : localExtents(bed.shape).map((p) => localToWorld(p, bed));

const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

/** Distance from `p` to segment `a`-`b`. */
const distanceToSegment = (p: Point, a: Point, b: Point): number => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  const t = lenSq === 0 ? 0 : clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq, 0, 1);
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};

/** Ray-casting point-in-polygon, for any simple polygon (convex or not). Boundary points may go either way. */
const insidePolygon = (p: Point, poly: Point[]): boolean => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
};

const distanceToOutline = (p: Point, poly: Point[]): number => {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) best = Math.min(best, distanceToSegment(p, poly[i], poly[(i + 1) % poly.length]));
  return best;
};

/** Strictly inside: in the polygon and not within epsilon of its boundary. */
const strictlyInside = (p: Point, poly: Point[]) => insidePolygon(p, poly) && distanceToOutline(p, poly) > OVERLAP_EPSILON;

/** Segments cross at a single point interior to both (touching and collinear contact do not count). */
const properlyCross = (a: Point, b: Point, c: Point, d: Point): boolean => {
  const d1 = cross(a, b, c);
  const d2 = cross(a, b, d);
  const d3 = cross(c, d, a);
  const d4 = cross(c, d, b);
  const eps = OVERLAP_EPSILON;
  return ((d1 > eps && d2 < -eps) || (d1 < -eps && d2 > eps)) && ((d3 > eps && d4 < -eps) || (d3 < -eps && d4 > eps));
};

/** A point guaranteed to lie inside a simple polygon: tries vertex-triple centroids (ears) until one is inside. */
const interiorPoint = (poly: Point[]): Point | null => {
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    const c = poly[(i + 2) % n];
    const p = { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 };
    if (strictlyInside(p, poly)) return p;
  }
  return null;
};

const polygonsOverlap = (a: Point[], b: Point[]): boolean => {
  if (a.length < 3 || b.length < 3) return false;
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      if (properlyCross(a[i], a[(i + 1) % a.length], b[j], b[(j + 1) % b.length])) return true;
    }
  }
  // No edges cross: either disjoint, one inside the other, or the outlines coincide. Test vertices,
  // edge midpoints and one interior point of each against the other.
  const samples = (poly: Point[]) => [
    ...poly,
    ...poly.map((p, i) => ({ x: (p.x + poly[(i + 1) % poly.length].x) / 2, y: (p.y + poly[(i + 1) % poly.length].y) / 2 })),
  ];
  if (samples(a).some((p) => strictlyInside(p, b)) || samples(b).some((p) => strictlyInside(p, a))) return true;
  const ia = interiorPoint(a);
  const ib = interiorPoint(b);
  return (ia !== null && strictlyInside(ia, b)) || (ib !== null && strictlyInside(ib, a));
};

const circlePolygonOverlap = (centre: Point, radius: number, poly: Point[]): boolean => {
  if (poly.length < 3) return false;
  return insidePolygon(centre, poly) || distanceToOutline(centre, poly) < radius - OVERLAP_EPSILON;
};

/**
 * True when two beds share area. Exact for every shape pair (rectangle, circle, polygon, any
 * rotation, convex or concave polygons): beds that only touch along an edge or at a point do not
 * overlap.
 */
export const bedsOverlap = (a: BedPlacement, b: BedPlacement): boolean => {
  const pa = worldOutline(a);
  const pb = worldOutline(b);
  if (a.shape.kind === "circle" && b.shape.kind === "circle") {
    return Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y) < a.shape.radius + b.shape.radius - OVERLAP_EPSILON;
  }
  if (a.shape.kind === "circle" && pb) return circlePolygonOverlap(a.position, a.shape.radius, pb);
  if (b.shape.kind === "circle" && pa) return circlePolygonOverlap(b.position, b.shape.radius, pa);
  return pa !== null && pb !== null && polygonsOverlap(pa, pb);
};

/** Wraps degrees into [0, 360). */
export const normalizeDegrees = (deg: number): number => {
  const r = ((deg % 360) + 360) % 360;
  return r >= 360 - 1e-9 ? 0 : r;
};

/** Distance (metres, local space) from the bed's origin to the top of its outline, where the rotation handle sits. */
export const topExtent = (shape: BedShape): number => {
  if (shape.kind === "circle") return shape.radius;
  const pts = localExtents(shape);
  return pts.length === 0 ? 0 : Math.max(0, -Math.min(...pts.map((p) => p.y)));
};

/**
 * Local-space point inside a polygon that is farthest from its edges (a grid search with refinement, like polylabel).
 * Works for concave shapes, where the centroid can fall in a notch. Falls back to the first vertex for a degenerate shape.
 */
export const polygonLabelPoint = (vertices: Point[]): Point => {
  if (vertices.length < 3) return vertices[0] ?? { x: 0, y: 0 };
  const xs = vertices.map((v) => v.x);
  const ys = vertices.map((v) => v.y);
  let minX = Math.min(...xs);
  let maxX = Math.max(...xs);
  let minY = Math.min(...ys);
  let maxY = Math.max(...ys);
  const depth = (p: Point) => (insidePolygon(p, vertices) ? distanceToOutline(p, vertices) : -distanceToOutline(p, vertices));
  let best = vertices[0];
  let bestDepth = -Infinity;
  const STEPS = 12;
  for (let round = 0; round < 6; round++) {
    const dx = (maxX - minX) / STEPS;
    const dy = (maxY - minY) / STEPS;
    for (let i = 0; i <= STEPS; i++) {
      for (let j = 0; j <= STEPS; j++) {
        const p = { x: minX + i * dx, y: minY + j * dy };
        const d = depth(p);
        if (d > bestDepth) {
          bestDepth = d;
          best = p;
        }
      }
    }
    // Zoom in on the best point so far.
    minX = best.x - dx;
    maxX = best.x + dx;
    minY = best.y - dy;
    maxY = best.y + dy;
  }
  return best;
};

/** World-space point where a bed's name is drawn: the middle of the shape (rectangles and circles are already centred on their position). */
export const bedLabelPoint = (bed: BedPlacement): Point =>
  bed.shape.kind === "polygon" ? localToWorld(polygonLabelPoint(bed.shape.vertices), bed) : bed.position;
