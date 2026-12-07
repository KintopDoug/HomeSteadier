import type { Viewport } from "./gardenGeometry";
import { snapStepMetres, type UnitSystem } from "./units";

const STORAGE_KEY = "gardenSnapGridVisible";

/** Reads the saved snap-grid toggle. Defaults to on when nothing is saved or storage is unavailable. */
export const loadSnapGridVisible = (): boolean => {
  try {
    return localStorage.getItem(STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
};

export const saveSnapGridVisible = (visible: boolean): void => {
  try {
    localStorage.setItem(STORAGE_KEY, String(visible));
  } catch {
    // Storage may be blocked or full; the toggle still works for this session.
  }
};

/** Lines are never drawn closer than this many screen pixels. */
export const MIN_LINE_GAP_PX = 8;

/** Allowed spacings as whole numbers of snap steps: 1 step, then round lengths (1 ft/5 ft/10 ft... or 1 m/5 m/10 m...). */
const SPACING_STEPS: Record<UnitSystem, number[]> = {
  // step = 6 in
  imperial: [1, 2, 10, 20, 100, 200, 1000, 2000, 10000, 20000],
  // step = 10 cm
  metric: [1, 10, 50, 100, 500, 1000, 5000, 10000],
};
/** A whole foot / metre, in snap steps. Lines on these are drawn stronger. */
const MAJOR_STEPS: Record<UnitSystem, number> = { imperial: 2, metric: 10 };

export interface SnapGridLines {
  /** Spacing between drawn lines in metres (always a whole number of snap steps). */
  spacing: number;
  /** Screen positions (px) of vertical lines. */
  minorX: number[];
  majorX: number[];
  /** Screen positions (px) of horizontal lines. */
  minorY: number[];
  majorY: number[];
}

/** The smallest allowed spacing (in snap steps) whose lines are at least `MIN_LINE_GAP_PX` apart. */
export const gridSpacingSteps = (scale: number, system: UnitSystem): number => {
  const stepPx = snapStepMetres(system) * scale;
  const options = SPACING_STEPS[system];
  return options.find((n) => n * stepPx >= MIN_LINE_GAP_PX) ?? options[options.length - 1];
};

/**
 * Snap-grid lines covering a `width` x `height` px canvas under `viewport`. Every line is a multiple of the snap step
 * from the world origin (0, 0), including at negative coordinates, so it is a real snap position.
 */
export const snapGridLines = (viewport: Viewport, width: number, height: number, system: UnitSystem): SnapGridLines => {
  const step = snapStepMetres(system);
  const steps = gridSpacingSteps(viewport.scale, system);
  const major = MAJOR_STEPS[system];
  const along = (offset: number, size: number) => {
    const minor: number[] = [];
    const strong: number[] = [];
    if (!(size > 0) || !(viewport.scale > 0)) return { minor, strong };
    const first = Math.floor((-offset / viewport.scale) / step / steps) - 1;
    const last = Math.ceil(((size - offset) / viewport.scale) / step / steps) + 1;
    for (let i = first; i <= last; i += 1) {
      const px = i * steps * step * viewport.scale + offset;
      if (px < -1 || px > size + 1) continue;
      ((i * steps) % major === 0 ? strong : minor).push(px);
    }
    return { minor, strong };
  };
  const x = along(viewport.offsetX, width);
  const y = along(viewport.offsetY, height);
  return { spacing: steps * step, minorX: x.minor, majorX: x.strong, minorY: y.minor, majorY: y.strong };
};
