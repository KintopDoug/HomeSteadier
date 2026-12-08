/**
 * Pure maths for drawing beds on the canvas. A drawing tool turns a drag (two world points, in
 * metres) into a `BedDraft`; the page and view model know nothing about which shape it was. Drag tools plug in
 * by adding a `DrawTool` to `DRAW_TOOLS`.
 */

import type { BedShape, Point } from "./gardenGeometry";
import { snapStepMetres, snapToStep, type UnitSystem } from "./units";

/** A bed that has been drawn but not yet saved. */
export interface BedDraft {
  shape: BedShape;
  /** World position of the shape's local origin (the centre, for a rectangle). */
  position: Point;
}

/** Tools that turn a drag into a bed. The Polygon tool is click-by-click instead (see polygonDraw.ts). */
export type DrawToolId = "rectangle" | "circle";
/** The Ruler tool (#171) measures; it never makes a bed. See garden/ruler.ts. */
export type ToolId = "select" | DrawToolId | "polygon" | "ruler";

export interface DrawTool {
  id: DrawToolId;
  label: string;
  /** Turns a drag into a draft, snapped to the unit's step; null when it is too small to keep. */
  fromDrag(start: Point, end: Point, system: UnitSystem): BedDraft | null;
}

const snapPoint = (p: Point, system: UnitSystem): Point => ({ x: snapToStep(p.x, system), y: snapToStep(p.y, system) });

/** Tolerance so a drag of exactly one step is not lost to floating point (6 in is 0.1524 m). */
const EPSILON = 1e-9;

export const rectangleTool: DrawTool = {
  id: "rectangle",
  label: "Rectangle",
  fromDrag(start, end, system) {
    const a = snapPoint(start, system);
    const b = snapPoint(end, system);
    const width = Math.abs(b.x - a.x);
    const length = Math.abs(b.y - a.y);
    const step = snapStepMetres(system);
    if (width < step - EPSILON || length < step - EPSILON) return null;
    return {
      shape: { kind: "rectangle", width, length },
      position: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    };
  },
};

/** Drag from the centre outward: the diameter is twice the drag distance, snapped to the unit's step. */
export const circleTool: DrawTool = {
  id: "circle",
  label: "Circle",
  fromDrag(start, end, system) {
    const centre = snapPoint(start, system);
    const diameter = snapToStep(2 * Math.hypot(end.x - start.x, end.y - start.y), system);
    if (diameter < snapStepMetres(system) - EPSILON) return null;
    return { shape: { kind: "circle", radius: diameter / 2 }, position: centre };
  },
};

export const DRAW_TOOLS: Record<DrawToolId, DrawTool> = { rectangle: rectangleTool, circle: circleTool };
