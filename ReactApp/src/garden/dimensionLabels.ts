/**
 * Dimension labels for beds on the garden canvas. Pure functions, no React/MobX/DOM. Everything is
 * computed in screen pixels from the bed's placement and the viewport, so labels keep a fixed size at
 * every zoom level, stay upright on rotated beds, and drop out when their edge is too short to hold them.
 */

import { localExtents, localToWorld, polygonEdgeLengths, worldToScreen, type BedPlacement, type BedShape, type Point, type Viewport } from "./gardenGeometry";
import { formatLength, type UnitSystem } from "./units";

export interface DimensionLabel {
  key: string;
  text: string;
  /** Screen position of the text centre. */
  at: Point;
  /** Text rotation in degrees, always within (-90, 90] so it is never upside down. */
  angleDeg: number;
  /** Dimension line (screen px) with end ticks, drawn when present. */
  line?: { a: Point; b: Point; tickA: [Point, Point]; tickB: [Point, Point] };
}

/** Distance from the edge to its dimension line / label, px. */
export const DIMENSION_OFFSET_PX = 14;
const TICK_HALF_PX = 4;
const CHAR_WIDTH_PX = 7;
const LABEL_PADDING_PX = 10;

/** Estimated rendered width of a label (12 px font). */
export const labelWidthPx = (text: string) => text.length * CHAR_WIDTH_PX + LABEL_PADDING_PX;

/** Folds an angle into (-90, 90] so text reads left to right and is never upside down. */
export const uprightAngle = (deg: number): number => {
  let a = ((deg % 360) + 360) % 360; // [0, 360)
  if (a > 90 && a <= 270) a -= 180;
  else if (a > 270) a -= 360;
  return a === -90 ? 90 : a;
};

/** Area in square metres. Polygon area is the absolute shoelace value. */
export const shapeArea = (shape: BedShape): number => {
  switch (shape.kind) {
    case "rectangle":
      return shape.width * shape.length;
    case "circle":
      return Math.PI * shape.radius * shape.radius;
    case "polygon": {
      const v = shape.vertices;
      let sum = 0;
      for (let i = 0; i < v.length; i++) {
        const j = (i + 1) % v.length;
        sum += v[i].x * v[j].y - v[j].x * v[i].y;
      }
      return Math.abs(sum) / 2;
    }
  }
};

const edgeLabel = (
  key: string,
  metres: number,
  a: Point,
  b: Point,
  outward: Point,
  system: UnitSystem,
  withLine: boolean,
): DimensionLabel | null => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const px = Math.hypot(dx, dy);
  const text = formatLength(metres, system);
  if (px < labelWidthPx(text)) return null;
  const off = { x: outward.x * DIMENSION_OFFSET_PX, y: outward.y * DIMENSION_OFFSET_PX };
  const la = { x: a.x + off.x, y: a.y + off.y };
  const lb = { x: b.x + off.x, y: b.y + off.y };
  const nx = -dy / px;
  const ny = dx / px;
  const tick = (p: Point): [Point, Point] => [
    { x: p.x - nx * TICK_HALF_PX, y: p.y - ny * TICK_HALF_PX },
    { x: p.x + nx * TICK_HALF_PX, y: p.y + ny * TICK_HALF_PX },
  ];
  // Text sits just outside the dimension line (or on the edge offset for polygons).
  const textOff = withLine ? 10 : 0;
  return {
    key,
    text,
    at: { x: (la.x + lb.x) / 2 + outward.x * textOff, y: (la.y + lb.y) / 2 + outward.y * textOff },
    angleDeg: uprightAngle((Math.atan2(dy, dx) * 180) / Math.PI),
    line: withLine ? { a: la, b: lb, tickA: tick(la), tickB: tick(lb) } : undefined,
  };
};

const unit = (p: Point): Point => {
  const l = Math.hypot(p.x, p.y) || 1;
  return { x: p.x / l, y: p.y / l };
};

/** Labels for one bed: rectangle width + length with dimension lines, circle diameter, one length per polygon edge. */
export const dimensionLabels = (
  bed: BedPlacement,
  viewport: Viewport,
  system: UnitSystem,
  /** Polygon edge labels are shown only for the selected bed or a polygon being drawn; pass false to leave them out. */
  polygonEdges = true,
): DimensionLabel[] => {
  const { shape } = bed;
  const screen = (p: Point) => worldToScreen(localToWorld(p, bed), viewport);
  const out: (DimensionLabel | null)[] = [];
  if (shape.kind === "rectangle") {
    const hw = shape.width / 2;
    const hl = shape.length / 2;
    const centre = screen({ x: 0, y: 0 });
    const outwardFrom = (mid: Point) => unit({ x: mid.x - centre.x, y: mid.y - centre.y });
    const topA = screen({ x: -hw, y: -hl });
    const topB = screen({ x: hw, y: -hl });
    const rightA = screen({ x: hw, y: -hl });
    const rightB = screen({ x: hw, y: hl });
    out.push(
      edgeLabel("width", shape.width, topA, topB, outwardFrom(screen({ x: 0, y: -hl })), system, true),
      edgeLabel("length", shape.length, rightA, rightB, outwardFrom(screen({ x: hw, y: 0 })), system, true),
    );
  } else if (shape.kind === "circle") {
    const a = screen({ x: -shape.radius, y: 0 });
    const b = screen({ x: shape.radius, y: 0 });
    const text = formatLength(shape.radius * 2, system);
    const px = Math.hypot(b.x - a.x, b.y - a.y);
    if (px >= labelWidthPx(text)) {
      const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      const nx = -(b.y - a.y) / px;
      const ny = (b.x - a.x) / px;
      // Offset the text to the upper side of the line so it never sits on top of it.
      const side = ny <= 0 ? 1 : -1;
      out.push({
        key: "diameter",
        text,
        at: { x: (a.x + b.x) / 2 + nx * side * 10, y: (a.y + b.y) / 2 + ny * side * 10 },
        angleDeg: uprightAngle(angle),
        line: {
          a,
          b,
          tickA: [
            { x: a.x - nx * TICK_HALF_PX, y: a.y - ny * TICK_HALF_PX },
            { x: a.x + nx * TICK_HALF_PX, y: a.y + ny * TICK_HALF_PX },
          ],
          tickB: [
            { x: b.x - nx * TICK_HALF_PX, y: b.y - ny * TICK_HALF_PX },
            { x: b.x + nx * TICK_HALF_PX, y: b.y + ny * TICK_HALF_PX },
          ],
        },
      });
    }
  } else if (polygonEdges) {
    const lengths = polygonEdgeLengths(shape.vertices);
    const pts = localExtents(shape).map(screen);
    const centroid = pts.reduce((c, p) => ({ x: c.x + p.x / pts.length, y: c.y + p.y / pts.length }), { x: 0, y: 0 });
    pts.forEach((a, i) => {
      const j = (i + 1) % pts.length;
      const b = pts[j];
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      out.push(edgeLabel(`edge-${i}`, lengths[i], a, b, unit({ x: mid.x - centroid.x, y: mid.y - centroid.y }), system, false));
    });
  }
  return out.filter((l): l is DimensionLabel => l !== null);
};

const LABELS_STORAGE_KEY = "gardenDimensionLabelsVisible";

/** Reads the saved dimension-labels toggle. Defaults to on when nothing is saved or storage is unavailable. */
export const loadDimensionLabelsVisible = (): boolean => {
  try {
    return localStorage.getItem(LABELS_STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
};

export const saveDimensionLabelsVisible = (visible: boolean): void => {
  try {
    localStorage.setItem(LABELS_STORAGE_KEY, String(visible));
  } catch {
    // Storage may be blocked or full; the toggle still works for this session.
  }
};
