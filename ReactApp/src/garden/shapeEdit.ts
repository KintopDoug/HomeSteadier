/**
 * Pure maths for reshaping a bed with its handles. No React, MobX or DOM.
 *
 * Handles live in the bed's local frame (origin at the bed's position, then rotated). A pointer is converted into
 * that frame, so a handle behaves the same on a rotated bed.
 */

import { MAX_POLYGON_VERTICES, MIN_POLYGON_VERTICES, selfIntersects } from "./polygonDraw";
import { localToWorld as toWorld, rotatePoint, worldToLocal as toLocal, type BedPlacement, type BedShape, type Point } from "./gardenGeometry";
import { snapStepMetres, snapToStep, type UnitSystem } from "./units";

/** The API accepts dimensions up to this many metres, and polygon coordinates within it of the bed origin. */
export const MAX_DIMENSION_M = 100;

export type HandleId =
  | { kind: "rect"; sx: -1 | 0 | 1; sy: -1 | 0 | 1 }
  | { kind: "radius" }
  | { kind: "vertex"; index: number };

export const handleKey = (h: HandleId): string =>
  h.kind === "rect" ? `rect:${h.sx}:${h.sy}` : h.kind === "radius" ? "radius" : `vertex:${h.index}`;

const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

const RECT_HANDLES: Array<[-1 | 0 | 1, -1 | 0 | 1]> = [
  [-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0],
];

/** Where each handle of a bed sits, in world metres. */
export const shapeHandles = (p: BedPlacement): Array<{ id: HandleId; world: Point }> => {
  const s = p.shape;
  switch (s.kind) {
    case "rectangle":
      return RECT_HANDLES.map(([sx, sy]) => ({
        id: { kind: "rect" as const, sx, sy },
        world: toWorld({ x: (sx * s.width) / 2, y: (sy * s.length) / 2 }, p),
      }));
    case "circle":
      return [{ id: { kind: "radius" as const }, world: toWorld({ x: s.radius, y: 0 }, p) }];
    case "polygon":
      return s.vertices.map((v, index) => ({ id: { kind: "vertex" as const, index }, world: toWorld(v, p) }));
  }
};

const clampDim = (n: number, system: UnitSystem) => Math.min(MAX_DIMENSION_M, Math.max(snapStepMetres(system), n));

/**
 * The bed after dragging `handle` to `world`, or null when the result is refused (a polygon whose edges would cross, or
 * a corner out of range). Sizes and corners snap to the unit step; a rectangle keeps the opposite edge fixed.
 */
export const dragHandle = (start: BedPlacement, handle: HandleId, world: Point, system: UnitSystem): BedPlacement | null => {
  const s = start.shape;
  const local = toLocal(world, start);
  if (handle.kind === "rect" && s.kind === "rectangle") {
    let { width, length } = s;
    let cx = 0;
    let cy = 0;
    if (handle.sx !== 0) {
      width = clampDim(snapToStep(handle.sx * local.x + s.width / 2, system), system);
      cx = -handle.sx * (s.width / 2) + (handle.sx * width) / 2;
    }
    if (handle.sy !== 0) {
      length = clampDim(snapToStep(handle.sy * local.y + s.length / 2, system), system);
      cy = -handle.sy * (s.length / 2) + (handle.sy * length) / 2;
    }
    const c = rotatePoint({ x: cx, y: cy }, start.rotationDeg);
    return {
      shape: { kind: "rectangle", width: round6(width), length: round6(length) },
      position: { x: round6(start.position.x + c.x), y: round6(start.position.y + c.y) },
      rotationDeg: start.rotationDeg,
    };
  }
  if (handle.kind === "radius" && s.kind === "circle") {
    const radius = clampDim(snapToStep(Math.hypot(local.x, local.y), system), system);
    return { ...start, shape: { kind: "circle", radius: round6(radius) } };
  }
  if (handle.kind === "vertex" && s.kind === "polygon") {
    const snappedWorld = { x: snapToStep(world.x, system), y: snapToStep(world.y, system) };
    const l = toLocal(snappedWorld, start);
    const point = { x: round6(l.x), y: round6(l.y) };
    if (Math.abs(point.x) > MAX_DIMENSION_M || Math.abs(point.y) > MAX_DIMENSION_M) return null;
    const vertices = s.vertices.map((v, i) => (i === handle.index ? point : { ...v }));
    if (selfIntersects(vertices)) return null;
    return { ...start, shape: { kind: "polygon", vertices } };
  }
  return null;
};

/** Pixel-tolerant nearest edge of a polygon: its index (edge i runs from vertex i to i+1) and the foot point, in local coords. */
export const nearestEdge = (
  vertices: Point[],
  localPoint: Point,
  maxDistance: number,
): { index: number; point: Point } | null => {
  let best: { index: number; point: Point; d: number } | null = null;
  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i];
    const b = vertices[(i + 1) % vertices.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) continue;
    const t = Math.min(1, Math.max(0, ((localPoint.x - a.x) * dx + (localPoint.y - a.y) * dy) / len2));
    const point = { x: a.x + t * dx, y: a.y + t * dy };
    const d = Math.hypot(localPoint.x - point.x, localPoint.y - point.y);
    if (d <= maxDistance && (!best || d < best.d)) best = { index: i, point, d };
  }
  return best && { index: best.index, point: best.point };
};

/** Polygon with a corner inserted on edge `edge` at `point`, or null when it is full or the result would cross. */
export const insertVertex = (shape: BedShape, edge: number, point: Point): BedShape | null => {
  if (shape.kind !== "polygon" || shape.vertices.length >= MAX_POLYGON_VERTICES) return null;
  const vertices = shape.vertices.map((v) => ({ ...v }));
  vertices.splice(edge + 1, 0, { x: round6(point.x), y: round6(point.y) });
  return selfIntersects(vertices) ? null : { kind: "polygon", vertices };
};

/** Polygon without corner `index`, or null when that would leave fewer than three or make the edges cross. */
export const removeVertexAt = (shape: BedShape, index: number): BedShape | null => {
  if (shape.kind !== "polygon" || shape.vertices.length <= MIN_POLYGON_VERTICES) return null;
  const vertices = shape.vertices.filter((_, i) => i !== index).map((v) => ({ ...v }));
  return selfIntersects(vertices) ? null : { kind: "polygon", vertices };
};
