/**
 * Pure plant layout for a bed's planting areas (#185). Everything is bed-local metres. Each plant is a circle whose
 * diameter is the crop's spacing, so sprites are to scale against the grid.
 *
 * Single crop: rows at pitch = spacing, plants at spacing along each row, starting half a spacing in from the area's
 * bounding box. A plant is kept only if its centre is inside the area and the bed with half a spacing of clearance from
 * the area's edge.
 *
 * Interplanting: where two or more areas of different crops overlap, rows cycle through those crops (A, B, A, B, ...).
 * The gap between rows is the AVERAGE of the two neighbouring crops' spacings (an assumption, change `rowGap`), and each
 * row uses its own crop's in-row spacing. The rest of each area uses the single-crop grid and skips the overlap. With
 * three or more crops in one cluster, the rows cycle through the cluster's crops and a row only places plants where its
 * crop is actually present.
 */

import { METRES_PER_INCH } from "./units";
import { pointInBed, distanceToPlantingEdge, pointInPlanting, type PlantingShape } from "./planting";
import type { BedShape, Bounds, Point } from "./gardenGeometry";

/** Spacing used when a crop has none. */
export const DEFAULT_SPACING_INCHES = 12;

export interface LayoutArea {
  id: number;
  cropTypeId: number;
  spacingInches: number | null;
  shape: PlantingShape;
}

export interface PlacedPlant {
  cropId: number;
  x: number;
  y: number;
  diameter: number;
}

const TOL = 1e-6;

export const spacingMetres = (inches: number | null | undefined): number =>
  (inches && inches > 0 ? inches : DEFAULT_SPACING_INCHES) * METRES_PER_INCH;

/** The gap between two neighbouring interplanted rows. */
export const rowGap = (a: number, b: number): number => (a + b) / 2;

const shapeBounds = (s: PlantingShape): Bounds => {
  const pts = s.kind === "rectangle"
    ? [{ x: s.x - s.width / 2, y: s.y - s.length / 2 }, { x: s.x + s.width / 2, y: s.y + s.length / 2 }]
    : s.vertices;
  return {
    minX: Math.min(...pts.map((p) => p.x)),
    minY: Math.min(...pts.map((p) => p.y)),
    maxX: Math.max(...pts.map((p) => p.x)),
    maxY: Math.max(...pts.map((p) => p.y)),
  };
};

const intersect = (a: Bounds, b: Bounds): Bounds | null => {
  const r = { minX: Math.max(a.minX, b.minX), minY: Math.max(a.minY, b.minY), maxX: Math.min(a.maxX, b.maxX), maxY: Math.min(a.maxY, b.maxY) };
  return r.minX <= r.maxX && r.minY <= r.maxY ? r : null;
};

const union = (a: Bounds, b: Bounds): Bounds => ({
  minX: Math.min(a.minX, b.minX), minY: Math.min(a.minY, b.minY), maxX: Math.max(a.maxX, b.maxX), maxY: Math.max(a.maxY, b.maxY),
});

export const layoutPlants = (areas: LayoutArea[], bed: BedShape): PlacedPlant[] => {
  const valid = areas.filter((a) => a.shape.kind === "rectangle" ? a.shape.width > 0 && a.shape.length > 0 : a.shape.vertices.length >= 3);
  const boxes = valid.map((a) => shapeBounds(a.shape));
  const spacing = valid.map((a) => spacingMetres(a.spacingInches));
  const coveringAreas = (p: Point) => valid.map((_, i) => i).filter((i) => pointInPlanting(p, valid[i].shape));
  const distinctCrops = (idx: number[]) => new Set(idx.map((i) => valid[i].cropTypeId));
  /** Is the point inside an area of this crop with half a spacing of clearance, and inside the bed? */
  const fits = (p: Point, cropId: number, s: number, covering: number[]) =>
    pointInBed(p, bed) &&
    covering.some((i) => valid[i].cropTypeId === cropId && distanceToPlantingEdge(p, valid[i].shape) >= s / 2 - TOL);

  const plants: PlacedPlant[] = [];

  // Interplanting clusters: areas of different crops whose bounding boxes overlap.
  const parent = valid.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const overlapBox = new Map<number, Bounds>();
  for (let i = 0; i < valid.length; i++) {
    for (let j = i + 1; j < valid.length; j++) {
      if (valid[i].cropTypeId === valid[j].cropTypeId) continue;
      if (!intersect(boxes[i], boxes[j])) continue;
      parent[find(i)] = find(j);
    }
  }
  for (let i = 0; i < valid.length; i++) {
    for (let j = i + 1; j < valid.length; j++) {
      if (valid[i].cropTypeId === valid[j].cropTypeId || find(i) !== find(j)) continue;
      const box = intersect(boxes[i], boxes[j]);
      if (!box) continue;
      const root = find(i);
      overlapBox.set(root, overlapBox.has(root) ? union(overlapBox.get(root)!, box) : box);
    }
  }

  // Single-crop grids, skipping anywhere a different crop also grows.
  valid.forEach((area, i) => {
    const s = spacing[i];
    const box = boxes[i];
    for (let y = box.minY + s / 2; y <= box.maxY + TOL; y += s) {
      for (let x = box.minX + s / 2; x <= box.maxX + TOL; x += s) {
        const p = { x, y };
        const covering = coveringAreas(p);
        if (covering.length === 0 || distinctCrops(covering).size > 1) continue;
        // Overlapping areas of the same crop: only the first one places the plant.
        if (covering[0] !== i) continue;
        if (fits(p, area.cropTypeId, s, covering)) plants.push({ cropId: area.cropTypeId, x, y, diameter: s });
      }
    }
  });

  // Interplanted rows in each cluster's overlap.
  for (const [root, box] of overlapBox) {
    const members = valid.map((_, i) => i).filter((i) => find(i) === root);
    const crops: number[] = [];
    for (const i of members) if (!crops.includes(valid[i].cropTypeId)) crops.push(valid[i].cropTypeId);
    const cropSpacing = (c: number) => spacing[members.find((i) => valid[i].cropTypeId === c)!];
    let y = box.minY + cropSpacing(crops[0]) / 2;
    for (let row = 0; y <= box.maxY + TOL; row++) {
      const cropId = crops[row % crops.length];
      const s = cropSpacing(cropId);
      for (let x = box.minX + s / 2; x <= box.maxX + TOL; x += s) {
        const p = { x, y };
        const covering = coveringAreas(p);
        if (distinctCrops(covering).size < 2 || !members.some((i) => covering.includes(i))) continue;
        if (fits(p, cropId, s, covering)) plants.push({ cropId, x, y, diameter: s });
      }
      y += rowGap(s, cropSpacing(crops[(row + 1) % crops.length]));
    }
  }
  return plants;
};

/** How many of the plants belong to this area (their crop matches and their centre lies inside it). */
export const plantsInArea = (plants: PlacedPlant[], area: LayoutArea): number =>
  plants.filter((p) => p.cropId === area.cropTypeId && pointInPlanting(p, area.shape)).length;
