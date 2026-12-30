/**
 * Pure maths and mapping for planting areas (#184): the crop-bearing regions drawn inside a bed. Every coordinate is
 * bed-local metres (the bed's origin, before its rotation), the same space the API stores, so a rotated bed needs no
 * special case: the world pointer is converted with `worldToLocal` and everything after that is axis-aligned.
 */

import type { PlantingAreaRequest } from "../models/request/PlantingAreaRequest";
import type { PlantingAreaResponse } from "../models/response/PlantingAreaResponse";
import { selfIntersects } from "./polygonDraw";
import { toNumber, type BedShape, type Point } from "./gardenGeometry";
import { METRES_PER_INCH } from "./units";

export type PlantingShape =
  | { kind: "rectangle"; /** Centre, bed-local. */ x: number; y: number; width: number; length: number }
  | { kind: "polygon"; vertices: Point[] };

export interface PlantingArea {
  id: number;
  bedId: number;
  cropTypeId: number;
  cropName: string;
  spacingInches: number | null;
  shape: PlantingShape;
}

/** A crop the user can pick in the search box. */
export interface CropOption {
  id: number;
  name: string;
  spacingInches: number | null;
}

const EPS = 1e-9;
const roundMicro = (n: number) => Math.round(n * 1e6) / 1e6;

export const clonePlantingShape = (s: PlantingShape): PlantingShape =>
  s.kind === "polygon" ? { kind: "polygon", vertices: s.vertices.map((v) => ({ x: v.x, y: v.y })) } : { ...s };

export const clonePlanting = (p: PlantingArea): PlantingArea => ({ ...p, shape: clonePlantingShape(p.shape) });

export const toPlantingArea = (r: PlantingAreaResponse): PlantingArea | null => {
  const g = r.geometry;
  let shape: PlantingShape;
  if (r.shapeType === "rectangle") {
    shape = { kind: "rectangle", x: toNumber(g?.x), y: toNumber(g?.y), width: toNumber(g?.width), length: toNumber(g?.length) };
  } else if (r.shapeType === "polygon") {
    shape = { kind: "polygon", vertices: (g?.vertices ?? []).map((v) => ({ x: toNumber(v.x), y: toNumber(v.y) })) };
  } else {
    return null;
  }
  return {
    id: toNumber(r.id),
    bedId: toNumber(r.gardenBedId),
    cropTypeId: toNumber(r.cropTypeId),
    cropName: r.cropName ?? "",
    spacingInches: r.spacingInches == null ? null : toNumber(r.spacingInches),
    shape,
  };
};

/**
 * The request body for a planting. Values are rounded to a micrometre so float noise never trips the server's inside-the-bed check.
 * `exact` sends them as they are: filling a bed copies the bed's own coordinates, and rounding those to nearest could push
 * an edge a micrometre outside a bed whose size has more than six decimals (#209).
 */
export const toPlantingRequest = (cropTypeId: number, shape: PlantingShape, exact = false): PlantingAreaRequest => {
  const round6 = exact ? (n: number) => n : roundMicro;
  return shape.kind === "rectangle"
    ? {
        cropTypeId,
        shapeType: "rectangle",
        geometry: { x: round6(shape.x), y: round6(shape.y), width: round6(shape.width), length: round6(shape.length) },
      }
    : {
        cropTypeId,
        shapeType: "polygon",
        geometry: { vertices: shape.vertices.map((v) => ({ x: round6(v.x), y: round6(v.y) })) },
      };
};

/** Corners of the polygon that stands in for a circle bed (the API allows at most 50 vertices). */
export const FILL_CIRCLE_CORNERS = 48;
/** How far the circle's corners sit inside the rim, in metres: more than `toPlantingRequest`'s micrometre rounding can move a point. */
const FILL_CIRCLE_INSET = 2e-6;

/**
 * The planting area that covers a whole bed (#195), in bed-local coordinates. A rectangle or polygon bed is copied
 * unchanged; a circle becomes a regular polygon whose corners sit just inside the rim so micrometre rounding can never
 * push one outside (the server's inside-the-bed check has no tolerance).
 */
export const fillBedShape = (bed: BedShape): PlantingShape => {
  switch (bed.kind) {
    case "rectangle":
      return { kind: "rectangle", x: 0, y: 0, width: bed.width, length: bed.length };
    case "polygon":
      return { kind: "polygon", vertices: bed.vertices.map((v) => ({ x: v.x, y: v.y })) };
    case "circle": {
      const r = Math.max(bed.radius - FILL_CIRCLE_INSET, 0);
      return {
        kind: "polygon",
        vertices: Array.from({ length: FILL_CIRCLE_CORNERS }, (_, i) => {
          const a = (2 * Math.PI * i) / FILL_CIRCLE_CORNERS;
          return { x: r * Math.cos(a), y: r * Math.sin(a) };
        }),
      };
    }
  }
};

/** Corner points of a planting shape, bed-local. */
export const plantingOutline = (s: PlantingShape): Point[] =>
  s.kind === "polygon"
    ? s.vertices
    : [
        { x: s.x - s.width / 2, y: s.y - s.length / 2 },
        { x: s.x + s.width / 2, y: s.y - s.length / 2 },
        { x: s.x + s.width / 2, y: s.y + s.length / 2 },
        { x: s.x - s.width / 2, y: s.y + s.length / 2 },
      ];

/** Area in square metres. */
export const plantingArea = (s: PlantingShape): number => {
  if (s.kind === "rectangle") return s.width * s.length;
  const v = s.vertices;
  let sum = 0;
  for (let i = 0; i < v.length; i++) {
    const j = (i + 1) % v.length;
    sum += v[i].x * v[j].y - v[j].x * v[i].y;
  }
  return Math.abs(sum) / 2;
};

/** Plants that fit at the crop's spacing (one per spacing x spacing square), or null when the crop has no spacing. */
export const plantCount = (s: PlantingShape, spacingInches: number | null): number | null => {
  if (!spacingInches || spacingInches <= 0) return null;
  const spacing = spacingInches * METRES_PER_INCH;
  return Math.floor(plantingArea(s) / (spacing * spacing) + 1e-9);
};

export const translatePlanting = (s: PlantingShape, dx: number, dy: number): PlantingShape =>
  s.kind === "rectangle"
    ? { ...s, x: s.x + dx, y: s.y + dy }
    : { kind: "polygon", vertices: s.vertices.map((v) => ({ x: v.x + dx, y: v.y + dy })) };

export const samePlantingShape = (a: PlantingShape, b: PlantingShape) => JSON.stringify(a) === JSON.stringify(b);

// ---- inside the bed ----

const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

const onSegment = (a: Point, b: Point, p: Point) =>
  Math.abs(cross(a, b, p)) < EPS &&
  Math.min(a.x, b.x) - EPS <= p.x && p.x <= Math.max(a.x, b.x) + EPS &&
  Math.min(a.y, b.y) - EPS <= p.y && p.y <= Math.max(a.y, b.y) + EPS;

/** Inside or on the boundary. */
const inPolygon = (p: Point, poly: Point[]): boolean => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (onSegment(a, b, p)) return true;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
};

const properlyCross = (a: Point, b: Point, c: Point, d: Point): boolean => {
  const d1 = cross(a, b, c);
  const d2 = cross(a, b, d);
  const d3 = cross(c, d, a);
  const d4 = cross(c, d, b);
  return ((d1 > EPS && d2 < -EPS) || (d1 < -EPS && d2 > EPS)) && ((d3 > EPS && d4 < -EPS) || (d3 < -EPS && d4 > EPS));
};

/** Is one bed-local point inside (or on the edge of) the bed's shape? */
export const pointInBed = (p: Point, bed: BedShape): boolean => {
  switch (bed.kind) {
    case "rectangle":
      return Math.abs(p.x) <= bed.width / 2 + EPS && Math.abs(p.y) <= bed.length / 2 + EPS;
    case "circle":
      return Math.hypot(p.x, p.y) <= bed.radius + EPS;
    case "polygon":
      return inPolygon(p, bed.vertices);
  }
};

/**
 * True when the outline lies inside the bed. Rectangles and circles are convex, so their corners decide; a polygon bed may
 * be concave, so each edge's midpoint is checked too and no edge may cross the bed's outline. The server applies the same rule.
 */
export const outlineInsideBed = (outline: Point[], bed: BedShape): boolean => {
  if (!outline.every((p) => pointInBed(p, bed))) return false;
  if (bed.kind !== "polygon") return true;
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];
    if (!inPolygon({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, bed.vertices)) return false;
    for (let j = 0; j < bed.vertices.length; j++) {
      if (properlyCross(a, b, bed.vertices[j], bed.vertices[(j + 1) % bed.vertices.length])) return false;
    }
  }
  return true;
};

export const plantingInsideBed = (s: PlantingShape, bed: BedShape): boolean =>
  (s.kind !== "polygon" || !selfIntersects(s.vertices)) && outlineInsideBed(plantingOutline(s), bed);

// ---- inside a planting area ----

/** Is a bed-local point inside (or on the edge of) the planting shape? */
export const pointInPlanting = (p: Point, s: PlantingShape): boolean =>
  s.kind === "rectangle"
    ? Math.abs(p.x - s.x) <= s.width / 2 + EPS && Math.abs(p.y - s.y) <= s.length / 2 + EPS
    : inPolygon(p, s.vertices);

const distToSegment = (p: Point, a: Point, b: Point): number => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};

/** Distance from a point to the nearest edge of the shape's outline. */
export const distanceToPlantingEdge = (p: Point, s: PlantingShape): number => {
  const o = plantingOutline(s);
  let best = Infinity;
  for (let i = 0; i < o.length; i++) best = Math.min(best, distToSegment(p, o[i], o[(i + 1) % o.length]));
  return best;
};
