import type { BedShape, Bounds } from "./gardenGeometry";

const STORAGE_KEY = "gardenGridVisible";

/** Reads the saved grid toggle. Defaults to on when nothing is saved or storage is unavailable. */
export const loadGridVisible = (): boolean => {
  try {
    return localStorage.getItem(STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
};

export const saveGridVisible = (visible: boolean): void => {
  try {
    localStorage.setItem(STORAGE_KEY, String(visible));
  } catch {
    // Storage may be blocked or full; the toggle still works for this session.
  }
};

/** Bounding box of a shape in bed-local coordinates. Its top-left corner is the grid origin. */
export const localBounds = (shape: BedShape): Bounds => {
  switch (shape.kind) {
    case "rectangle":
      return { minX: -shape.width / 2, minY: -shape.length / 2, maxX: shape.width / 2, maxY: shape.length / 2 };
    case "circle":
      return { minX: -shape.radius, minY: -shape.radius, maxX: shape.radius, maxY: shape.radius };
    case "polygon": {
      const xs = shape.vertices.map((v) => v.x);
      const ys = shape.vertices.map((v) => v.y);
      return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
    }
  }
};

/** Cap so a huge bed in a tiny unit can never produce an unbounded number of lines. */
export const MAX_GRID_LINES = 400;

/**
 * Grid line positions (bed-local, metres) inside `bounds`: vertical lines' x values and horizontal lines' y values,
 * spaced `size` apart starting at the bounds' top-left corner. The edges themselves are left to the bed outline.
 * Returns empty lists when the grid would be too dense to be useful.
 */
export const gridLines = (bounds: Bounds, size: number): { xs: number[]; ys: number[] } => {
  const along = (min: number, max: number): number[] => {
    const out: number[] = [];
    for (let i = 1; min + i * size < max - 1e-9; i += 1) out.push(min + i * size);
    return out;
  };
  if (!(size > 0)) return { xs: [], ys: [] };
  const count = (span: number) => Math.floor(span / size);
  if (count(bounds.maxX - bounds.minX) + count(bounds.maxY - bounds.minY) > MAX_GRID_LINES) return { xs: [], ys: [] };
  return { xs: along(bounds.minX, bounds.maxX), ys: along(bounds.minY, bounds.maxY) };
};
