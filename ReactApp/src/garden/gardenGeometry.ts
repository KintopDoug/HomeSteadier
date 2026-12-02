/**
 * Pure geometry and zoom maths for the garden canvas. No React, MobX or DOM, so later stories
 * (drawing, moving, editing) can reuse it.
 *
 * Units: world coordinates are metres (as stored by the API), x to the right, y down. Rotation is
 * in degrees, clockwise on screen. A bed's position is the world point its local origin sits at:
 * rectangles and circles are centred on it, polygon vertices are offsets from it.
 */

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

export const METRES_PER_INCH = 0.0254;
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

const NICE_STEPS_INCHES = [1, 2, 6, 12, 24, 36, 60, 120, 240, 600, 1200, 2400, 6000, 12000, 24000, 60000, 120000, 240000];

/**
 * Scale bar for imperial units: picks the largest "nice" length that fits in `maxBarPx`.
 * Lengths of a foot or more are shown in feet, shorter ones in inches.
 */
export const scaleBar = (scale: number, maxBarPx = 140): { widthPx: number; label: string } => {
  const pxPerInch = scale * METRES_PER_INCH;
  let inches = NICE_STEPS_INCHES[0];
  for (const step of NICE_STEPS_INCHES) {
    if (step * pxPerInch <= maxBarPx) inches = step;
  }
  const label = inches >= 12 ? `${inches / 12} ft` : `${inches} in`;
  return { widthPx: inches * pxPerInch, label };
};
