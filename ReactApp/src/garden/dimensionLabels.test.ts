import { describe, expect, it } from "vitest";
import { dimensionLabels, shapeArea, uprightAngle } from "./dimensionLabels";
import type { BedPlacement, Viewport } from "./gardenGeometry";
import { formatArea } from "./units";

const vp = (scale: number): Viewport => ({ scale, offsetX: 300, offsetY: 300 });
const rect = (rotationDeg = 0): BedPlacement => ({
  shape: { kind: "rectangle", width: 2, length: 3 },
  position: { x: 0, y: 0 },
  rotationDeg,
});

describe("dimensionLabels", () => {
  it("labels a rectangle's width and length with dimension lines and ticks", () => {
    const labels = dimensionLabels(rect(), vp(100), "metric");
    expect(labels.map((l) => [l.key, l.text])).toEqual([
      ["width", "2.00 m"],
      ["length", "3.00 m"],
    ]);
    expect(labels.every((l) => l.line)).toBe(true);
  });

  it("labels a circle's diameter", () => {
    const labels = dimensionLabels({ shape: { kind: "circle", radius: 1 }, position: { x: 0, y: 0 }, rotationDeg: 0 }, vp(100), "metric");
    expect(labels.map((l) => l.text)).toEqual(["2.00 m"]);
  });

  it("labels every polygon edge", () => {
    const bed: BedPlacement = {
      shape: { kind: "polygon", vertices: [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 4 }] },
      position: { x: 0, y: 0 },
      rotationDeg: 0,
    };
    expect(dimensionLabels(bed, vp(100), "metric").map((l) => l.text).sort()).toEqual(["3.00 m", "4.00 m", "5.00 m"]);
  });

  it("leaves polygon edge labels out when asked, but still labels other shapes", () => {
    const bed: BedPlacement = {
      shape: { kind: "polygon", vertices: [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 4 }] },
      position: { x: 0, y: 0 },
      rotationDeg: 0,
    };
    expect(dimensionLabels(bed, vp(100), "metric", false)).toEqual([]);
    expect(dimensionLabels(rect(), vp(100), "metric", false)).toHaveLength(2);
  });

  it("labels the edges of a rotated polygon with their true lengths", () => {
    const bed: BedPlacement = {
      shape: { kind: "polygon", vertices: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 2 }, { x: 0, y: 2 }] },
      position: { x: 0, y: 0 },
      rotationDeg: 53,
    };
    expect(dimensionLabels(bed, vp(100), "metric").map((l) => l.text)).toEqual(["4.00 m", "2.00 m", "4.00 m", "2.00 m"]);
  });

  it("uses the active unit", () => {
    expect(dimensionLabels(rect(), vp(100), "imperial")[0].text).toBe("6' 7\"");
  });

  it("hides a label whose edge is too short on screen, and keeps the rest", () => {
    const labels = dimensionLabels(rect(), vp(30), "metric"); // width 60 px, length 90 px
    expect(labels.map((l) => l.key)).toEqual(["width", "length"]);
    expect(dimensionLabels(rect(), vp(20), "metric").map((l) => l.key)).toEqual(["length"]); // width 40 px < label
    expect(dimensionLabels(rect(), vp(10), "metric")).toEqual([]);
  });

  it("keeps the label offset the same number of pixels at every zoom", () => {
    const gap = (scale: number) => {
      const l = dimensionLabels(rect(), vp(scale), "metric").find((x) => x.key === "width")!;
      return Math.hypot(l.line!.a.x - (300 - scale), l.line!.a.y - (300 - 1.5 * scale));
    };
    expect(gap(60)).toBeCloseTo(gap(200));
  });

  it("never turns text upside down on rotated beds", () => {
    for (let deg = 0; deg < 360; deg += 15) {
      for (const l of dimensionLabels(rect(deg), vp(100), "metric")) {
        expect(l.angleDeg).toBeGreaterThan(-90);
        expect(l.angleDeg).toBeLessThanOrEqual(90);
      }
    }
  });
});

describe("uprightAngle", () => {
  it("folds into (-90, 90]", () => {
    expect(uprightAngle(180)).toBe(0);
    expect(uprightAngle(135)).toBe(-45);
    expect(uprightAngle(-135)).toBe(45);
    expect(uprightAngle(270)).toBe(90);
    expect(uprightAngle(-90)).toBe(90);
  });
});

describe("area", () => {
  it("computes rectangle, circle and polygon areas", () => {
    expect(shapeArea({ kind: "rectangle", width: 2, length: 3 })).toBe(6);
    expect(shapeArea({ kind: "circle", radius: 1 })).toBeCloseTo(Math.PI);
    expect(shapeArea({ kind: "polygon", vertices: [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 4 }] })).toBe(6);
  });

  it("formats in the active unit", () => {
    expect(formatArea(6, "metric")).toBe("6.00 m²");
    expect(formatArea(0.3048 * 0.3048 * 12, "imperial")).toBe("12 sq ft");
    expect(formatArea(1, "imperial")).toBe("10.8 sq ft");
  });
});
