import { describe, expect, it } from "vitest";
import type { BedPlacement, Viewport } from "./gardenGeometry";
import { bedNameBox, boxesOverlap, layoutBedLabels } from "./labelLayout";
import type { PlantingArea } from "./planting";

const viewport: Viewport = { scale: 100, offsetX: 0, offsetY: 0 };
const rect = (width: number, length: number, rotationDeg = 0): BedPlacement => ({
  shape: { kind: "rectangle", width, length },
  position: { x: 5, y: 5 },
  rotationDeg,
});
const planting = (id: number, shape: PlantingArea["shape"], cropName = "Tomato"): PlantingArea => ({ id, bedId: 1, cropTypeId: id, cropName, spacingInches: null, shape });
const fill = (w: number, l: number) => ({ kind: "rectangle" as const, x: 0, y: 0, width: w, length: l });

describe("bed label layout", () => {
  it("puts the bed name inside the top of a rectangle", () => {
    const box = bedNameBox(rect(2, 3), "Bed 1", viewport);
    expect(box.at.x).toBeCloseTo(500);
    expect(box.at.y).toBeGreaterThan(350);
    expect(box.at.y).toBeLessThan(500);
  });

  it("keeps the bed name clear of a planting covering the whole bed's centre", () => {
    const { name, plantings } = layoutBedLabels(rect(2, 3), "Bed 1", [planting(1, fill(2, 3))], viewport);
    expect(plantings.has(1)).toBe(true);
    expect(boxesOverlap(name, plantings.get(1)!)).toBe(false);
  });

  it("works for circle beds", () => {
    const bed: BedPlacement = { shape: { kind: "circle", radius: 1.5 }, position: { x: 5, y: 5 }, rotationDeg: 0 };
    const { name, plantings } = layoutBedLabels(bed, "Round", [planting(1, fill(2, 2))], viewport);
    expect(name.at.y).toBeLessThan(500);
    expect(boxesOverlap(name, plantings.get(1)!)).toBe(false);
  });

  it("works for polygon beds and polygon plantings", () => {
    const vertices = [{ x: -1.5, y: -1.5 }, { x: 1.5, y: -1.5 }, { x: 1.5, y: 1.5 }, { x: -1.5, y: 1.5 }];
    const bed: BedPlacement = { shape: { kind: "polygon", vertices }, position: { x: 5, y: 5 }, rotationDeg: 20 };
    const { name, plantings } = layoutBedLabels(bed, "Poly", [planting(1, { kind: "polygon", vertices })], viewport);
    expect(plantings.has(1)).toBe(true);
    expect(boxesOverlap(name, plantings.get(1)!)).toBe(false);
  });

  it("follows the bed when it moves", () => {
    const a = bedNameBox(rect(2, 3), "Bed", viewport);
    const b = bedNameBox({ ...rect(2, 3), position: { x: 6, y: 7 } }, "Bed", viewport);
    expect(b.at.x - a.at.x).toBeCloseTo(100);
    expect(b.at.y - a.at.y).toBeCloseTo(200);
  });

  it("drops the smaller of two colliding planting labels", () => {
    const rows = [
      planting(1, { kind: "rectangle", x: 0, y: 0, width: 2, length: 0.3 }, "Basil"),
      planting(2, { kind: "rectangle", x: 0, y: 0.05, width: 1, length: 0.3 }, "Chives"),
    ];
    const { plantings } = layoutBedLabels(rect(2, 3), "Bed", rows, viewport);
    expect(plantings.has(1)).toBe(true);
    expect(plantings.has(2)).toBe(false);
  });

  it("drops a label whose planting is too small on screen, and shows it again zoomed in", () => {
    const tiny = [planting(1, fill(0.1, 0.1), "Tomato")];
    expect(layoutBedLabels(rect(2, 3), "Bed", tiny, viewport).plantings.has(1)).toBe(false);
    expect(layoutBedLabels(rect(2, 3), "Bed", tiny, { ...viewport, scale: 800 }).plantings.has(1)).toBe(true);
  });
});
