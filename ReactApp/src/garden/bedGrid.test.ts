import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gridLines, loadGridVisible, localBounds, saveGridVisible } from "./bedGrid";

describe("bedGrid", () => {
  it("anchors at the top-left of the local bounding box", () => {
    expect(localBounds({ kind: "rectangle", width: 4, length: 2 })).toEqual({ minX: -2, minY: -1, maxX: 2, maxY: 1 });
    expect(localBounds({ kind: "circle", radius: 1.5 })).toEqual({ minX: -1.5, minY: -1.5, maxX: 1.5, maxY: 1.5 });
    expect(
      localBounds({ kind: "polygon", vertices: [{ x: 1, y: 2 }, { x: 5, y: 2 }, { x: 3, y: 6 }] }),
    ).toEqual({ minX: 1, minY: 2, maxX: 5, maxY: 6 });
  });

  it("spaces lines from the origin and keeps the partial last square", () => {
    const { xs, ys } = gridLines({ minX: -2, minY: -1, maxX: 1.5, maxY: 1 }, 1);
    expect(xs).toEqual([-1, 0, 1]);
    expect(ys).toEqual([0]);
  });

  it("draws nothing when too dense", () => {
    expect(gridLines({ minX: 0, minY: 0, maxX: 1000, maxY: 1000 }, 1)).toEqual({ xs: [], ys: [] });
  });
});

describe("grid preference", () => {
  beforeEach(() => {
    const data = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("defaults to on and remembers off", () => {
    expect(loadGridVisible()).toBe(true);
    saveGridVisible(false);
    expect(loadGridVisible()).toBe(false);
    saveGridVisible(true);
    expect(loadGridVisible()).toBe(true);
  });

  it("survives blocked storage", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    });
    expect(loadGridVisible()).toBe(true);
    expect(() => saveGridVisible(false)).not.toThrow();
  });
});
