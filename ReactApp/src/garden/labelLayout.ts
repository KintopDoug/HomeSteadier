/**
 * Placement of the bed name and the crop names of its plantings on the garden canvas. Pure functions in screen
 * pixels (no React/MobX/DOM), so the bed name never lands on a planting label and both keep a fixed size at every zoom.
 *
 * The bed name is a header just inside the bed's top edge, which keeps the centre free for plantings. A planting label
 * stays at the planting's centre; it is dropped when its planting is too small on screen to hold it, or when it would
 * collide with the bed name or with a label already kept (larger plantings win).
 */

import { localToWorld, polygonLabelPoint, worldToScreen, type BedPlacement, type Point, type Viewport } from "./gardenGeometry";
import type { PlantingArea } from "./planting";

export interface LabelBox {
  /** Screen centre of the text. */
  at: Point;
  width: number;
  height: number;
}

const BED_CHAR_PX = 7.5;
const PLANT_CHAR_PX = 6.5;
const PAD_PX = 10;
export const BED_LABEL_HEIGHT_PX = 20;
export const PLANTING_LABEL_HEIGHT_PX = 18;
/** A planting label is shown only when its planting is at least this fraction of the label's width on screen. */
const FIT_FRACTION = 0.6;

export const bedLabelSize = (text: string) => ({ width: text.length * BED_CHAR_PX + PAD_PX, height: BED_LABEL_HEIGHT_PX });
export const plantingLabelSize = (text: string) => ({ width: text.length * PLANT_CHAR_PX + PAD_PX, height: PLANTING_LABEL_HEIGHT_PX });

export const boxesOverlap = (a: LabelBox, b: LabelBox): boolean =>
  Math.abs(a.at.x - b.at.x) < (a.width + b.width) / 2 && Math.abs(a.at.y - b.at.y) < (a.height + b.height) / 2;

/** The bed's outline in screen space (a circle is approximated by a 48-gon). */
export const screenOutline = (bed: BedPlacement, viewport: Viewport): Point[] => {
  const { shape } = bed;
  const local: Point[] =
    shape.kind === "circle"
      ? Array.from({ length: 48 }, (_, i) => ({
          x: shape.radius * Math.cos((i / 48) * 2 * Math.PI),
          y: shape.radius * Math.sin((i / 48) * 2 * Math.PI),
        }))
      : shape.kind === "rectangle"
        ? [
            { x: -shape.width / 2, y: -shape.length / 2 },
            { x: shape.width / 2, y: -shape.length / 2 },
            { x: shape.width / 2, y: shape.length / 2 },
            { x: -shape.width / 2, y: shape.length / 2 },
          ]
        : shape.vertices;
  return local.map((p) => worldToScreen(localToWorld(p, bed), viewport));
};

/** The widest stretch of the polygon along the horizontal line at `y`, as [left, right], or null when the line misses it. */
const widestSpan = (outline: Point[], y: number): [number, number] | null => {
  const xs: number[] = [];
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];
    if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) xs.push(a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x));
  }
  xs.sort((p, q) => p - q);
  let best: [number, number] | null = null;
  for (let i = 0; i + 1 < xs.length; i += 2) {
    if (!best || xs[i + 1] - xs[i] > best[1] - best[0]) best = [xs[i], xs[i + 1]];
  }
  return best;
};

/**
 * Box for the bed name: a header inside the top of the bed, on the first row (going down from the top edge, at most
 * halfway) where the shape is wide enough to hold the text. Falls back to the widest row tried when none is.
 */
export const bedNameBox = (bed: BedPlacement, name: string, viewport: Viewport): LabelBox => {
  const outline = screenOutline(bed, viewport);
  const size = bedLabelSize(name);
  const top = Math.min(...outline.map((p) => p.y));
  const bottom = Math.max(...outline.map((p) => p.y));
  const maxDown = Math.max(0, (bottom - top) / 2);
  const firstRow = Math.min(size.height / 2 + 2, maxDown);
  let best: { y: number; x: number; span: number } | null = null;
  for (let d = firstRow; d <= Math.max(firstRow, maxDown); d += 4) {
    const y = top + d;
    const span = widestSpan(outline, y);
    if (!span) continue;
    const width = span[1] - span[0];
    const x = (span[0] + span[1]) / 2;
    if (width >= size.width) return { at: { x, y }, ...size };
    if (!best || width > best.span) best = { y, x, span: width };
  }
  if (best) return { at: { x: best.x, y: best.y }, ...size };
  const centre = worldToScreen(bed.position, viewport);
  return { at: centre, ...size };
};

const plantingCentre = (p: PlantingArea): Point => (p.shape.kind === "rectangle" ? { x: p.shape.x, y: p.shape.y } : polygonLabelPoint(p.shape.vertices));

const plantingScreenBounds = (p: PlantingArea, bed: BedPlacement, viewport: Viewport) => {
  const local: Point[] =
    p.shape.kind === "rectangle"
      ? [
          { x: p.shape.x - p.shape.width / 2, y: p.shape.y - p.shape.length / 2 },
          { x: p.shape.x + p.shape.width / 2, y: p.shape.y - p.shape.length / 2 },
          { x: p.shape.x + p.shape.width / 2, y: p.shape.y + p.shape.length / 2 },
          { x: p.shape.x - p.shape.width / 2, y: p.shape.y + p.shape.length / 2 },
        ]
      : p.shape.vertices;
  const pts = local.map((v) => worldToScreen(localToWorld(v, bed), viewport));
  const xs = pts.map((v) => v.x);
  const ys = pts.map((v) => v.y);
  return { width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
};

export interface BedLabels {
  name: LabelBox;
  /** Crop-name labels that fit, keyed by planting id; plantings whose label was dropped are absent. */
  plantings: Map<number, LabelBox>;
}

export const layoutBedLabels = (bed: BedPlacement, name: string, plantings: PlantingArea[], viewport: Viewport): BedLabels => {
  const nameBox = bedNameBox(bed, name, viewport);
  const candidates = plantings
    .map((p) => {
      const size = plantingLabelSize(p.cropName);
      const bounds = plantingScreenBounds(p, bed, viewport);
      const at = worldToScreen(localToWorld(plantingCentre(p), bed), viewport);
      return { id: p.id, box: { at, ...size } as LabelBox, fits: bounds.width >= size.width * FIT_FRACTION && bounds.height >= size.height * FIT_FRACTION, size: bounds.width * bounds.height };
    })
    .filter((c) => c.fits)
    .sort((a, b) => b.size - a.size || a.id - b.id);
  const kept = new Map<number, LabelBox>();
  const taken: LabelBox[] = [nameBox];
  for (const c of candidates) {
    if (taken.some((t) => boxesOverlap(t, c.box))) continue;
    kept.set(c.id, c.box);
    taken.push(c.box);
  }
  return { name: nameBox, plantings: kept };
};
