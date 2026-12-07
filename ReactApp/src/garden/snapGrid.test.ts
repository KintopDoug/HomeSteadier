import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_SCALE, MIN_SCALE } from "./gardenGeometry";
import { gridSpacingSteps, loadSnapGridVisible, MIN_LINE_GAP_PX, saveSnapGridVisible, snapGridLines } from "./snapGrid";
import { snapStepMetres } from "./units";

const all = (l: ReturnType<typeof snapGridLines>) => ({
  x: [...l.minorX, ...l.majorX].sort((a, b) => a - b),
  y: [...l.minorY, ...l.majorY].sort((a, b) => a - b),
});

describe("snapGridLines", () => {
  it("spaces lines by the snap step per unit system", () => {
    const imperial = snapGridLines({ scale: 400, offsetX: 0, offsetY: 0 }, 200, 100, "imperial");
    expect(imperial.spacing).toBeCloseTo(0.1524);
    const metric = snapGridLines({ scale: 400, offsetX: 0, offsetY: 0 }, 200, 100, "metric");
    expect(metric.spacing).toBeCloseTo(0.1);
    expect(all(metric).x.slice(0, 3)).toEqual([0, 40, 80].map((v) => expect.closeTo(v, 6)));
  });

  it("aligns every line to the world origin, including negative coordinates", () => {
    const viewport = { scale: 300, offsetX: 1234.5, offsetY: -77.3 }; // panned: world x/y negative at the left/top
    const lines = snapGridLines(viewport, 800, 600, "metric");
    const step = snapStepMetres("metric");
    for (const px of all(lines).x) {
      const world = (px - viewport.offsetX) / viewport.scale;
      expect(Math.abs(world / step - Math.round(world / step))).toBeLessThan(1e-9);
    }
    expect(all(lines).x.some((px) => (px - viewport.offsetX) / viewport.scale < 0)).toBe(true);
    for (const px of all(lines).y) {
      const world = (px - viewport.offsetY) / viewport.scale;
      expect(Math.abs(world / step - Math.round(world / step))).toBeLessThan(1e-9);
    }
  });

  it("covers the whole canvas with no gap at either edge", () => {
    const { x } = all(snapGridLines({ scale: 500, offsetX: -333, offsetY: 0 }, 900, 400, "imperial"));
    const gap = 6 * 0.0254 * 500; // one snap step in px: the most a line can sit short of an edge
    expect(x[0]).toBeLessThanOrEqual(gap);
    expect(x[x.length - 1]).toBeGreaterThanOrEqual(900 - gap);
  });

  it("thins at minimum zoom so lines are at least 8 px apart and are still snap positions", () => {
    for (const system of ["imperial", "metric"] as const) {
      const lines = snapGridLines({ scale: MIN_SCALE, offsetX: 10, offsetY: 10 }, 1600, 900, system);
      const { x } = all(lines);
      expect(x.length).toBeGreaterThan(5);
      for (let i = 1; i < x.length; i += 1) expect(x[i] - x[i - 1]).toBeGreaterThanOrEqual(MIN_LINE_GAP_PX - 1e-9);
      const n = lines.spacing / snapStepMetres(system);
      expect(Math.abs(n - Math.round(n))).toBeLessThan(1e-9);
    }
  });

  it("uses round lengths when thinned", () => {
    expect(snapGridLines({ scale: MIN_SCALE, offsetX: 0, offsetY: 0 }, 100, 100, "metric").spacing).toBeCloseTo(1); // 1 m
    expect(snapGridLines({ scale: MIN_SCALE, offsetX: 0, offsetY: 0 }, 100, 100, "imperial").spacing).toBeCloseTo(0.3048 * 5); // 5 ft
  });

  it("draws every snap line at maximum zoom and marks whole feet / metres as major", () => {
    expect(gridSpacingSteps(MAX_SCALE, "imperial")).toBe(1);
    const lines = snapGridLines({ scale: MAX_SCALE, offsetX: 0, offsetY: 0 }, 2000, 100, "imperial");
    expect(lines.majorX.length).toBeGreaterThan(0);
    expect(lines.minorX.length).toBeGreaterThan(0);
    expect(lines.majorX[0]).toBeCloseTo(0);
    const metric = snapGridLines({ scale: 1000, offsetX: 0, offsetY: 0 }, 1500, 100, "metric");
    expect(metric.majorX.map((v) => Math.round(v))).toEqual([0, 1000]);
  });

  it("keeps the line count small on a large window at minimum zoom", () => {
    const lines = snapGridLines({ scale: MIN_SCALE, offsetX: 0, offsetY: 0 }, 4000, 2500, "metric");
    expect(all(lines).x.length + all(lines).y.length).toBeLessThan(4000 / MIN_LINE_GAP_PX + 2500 / MIN_LINE_GAP_PX + 10);
  });
});

describe("snap grid persistence", () => {
  let data: Map<string, string>;
  beforeEach(() => {
    data = new Map();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("defaults to on, and remembers off under its own key", () => {
    expect(loadSnapGridVisible()).toBe(true);
    saveSnapGridVisible(false);
    expect(loadSnapGridVisible()).toBe(false);
    expect([...data.keys()]).toEqual(["gardenSnapGridVisible"]);
  });

  it("survives storage that throws", () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
    expect(loadSnapGridVisible()).toBe(true);
    expect(() => saveSnapGridVisible(false)).not.toThrow();
  });
});
