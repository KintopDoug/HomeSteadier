import { describe, expect, it } from "vitest";
import { layoutPlants, plantsInArea, spacingMetres, type LayoutArea } from "./plantLayout";
import type { BedShape } from "./gardenGeometry";
import type { PlantingShape } from "./planting";

const bed: BedShape = { kind: "rectangle", width: 4, length: 4 };
const rect = (x: number, y: number, width: number, length: number): PlantingShape => ({ kind: "rectangle", x, y, width, length });
const area = (id: number, cropTypeId: number, spacingInches: number | null, shape: PlantingShape): LayoutArea => ({ id, cropTypeId, spacingInches, shape });

describe("layoutPlants", () => {
  it("puts 3 x 3 plants of a 12 in crop in a 1 m square, sized to the spacing", () => {
    const plants = layoutPlants([area(1, 1, 12, rect(0, 0, 1, 1))], bed);
    expect(plants).toHaveLength(9);
    expect(plants.every((p) => Math.abs(p.diameter - 0.3048) < 1e-9)).toBe(true);
    expect(new Set(plants.map((p) => p.y.toFixed(4))).size).toBe(3);
    // first plant half a spacing in from the corner
    expect(Math.min(...plants.map((p) => p.x))).toBeCloseTo(-0.5 + 0.1524);
  });

  it("leaves out plants that would not fit near a polygon's corners", () => {
    const triangle: PlantingShape = { kind: "polygon", vertices: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }] };
    const plants = layoutPlants([area(1, 1, 12, triangle)], bed);
    expect(plants.length).toBeGreaterThan(0);
    expect(plants.length).toBeLessThan(9);
    for (const p of plants) expect(p.x + p.y).toBeLessThanOrEqual(1 - 0.1524 * Math.SQRT2 + 1e-6);
  });

  it("keeps plants inside the bed", () => {
    const small: BedShape = { kind: "rectangle", width: 0.5, length: 0.5 };
    const plants = layoutPlants([area(1, 1, 12, rect(0, 0, 1, 1))], small);
    expect(plants.every((p) => Math.abs(p.x) <= 0.25 && Math.abs(p.y) <= 0.25)).toBe(true);
    expect(plants.length).toBeLessThan(9);
  });

  it("alternates rows in an overlap, each crop at its own in-row spacing, with the averaged gap", () => {
    const tomato = area(1, 1, 24, rect(0, 0, 2, 1)); // x -1..1
    const basil = area(2, 2, 12, rect(0.5, 0, 2, 1)); // x -0.5..1.5, overlap x -0.5..1
    const plants = layoutPlants([tomato, basil], bed);
    const inOverlap = plants.filter((p) => p.x >= -0.5 && p.x <= 1);
    const rows = [...new Set(inOverlap.map((p) => p.y.toFixed(4)))].map(Number).sort((a, b) => a - b);
    expect(rows.length).toBeGreaterThanOrEqual(2);
    const cropOfRow = rows.map((y) => new Set(inOverlap.filter((p) => Math.abs(p.y - y) < 1e-4).map((p) => p.cropId)));
    cropOfRow.forEach((s, i) => {
      expect(s.size).toBe(1);
      expect([...s][0]).toBe(i % 2 === 0 ? 1 : 2);
    });
    const avg = (spacingMetres(24) + spacingMetres(12)) / 2;
    for (let i = 1; i < rows.length; i++) expect(rows[i] - rows[i - 1]).toBeCloseTo(avg, 6);
    const basilRow = inOverlap.filter((p) => p.cropId === 2).map((p) => p.x).sort((a, b) => a - b);
    expect(basilRow[1] - basilRow[0]).toBeCloseTo(spacingMetres(12), 6);
    // outside the overlap each crop keeps its single-crop grid
    expect(plants.some((p) => p.cropId === 1 && p.x < -0.5)).toBe(true);
    expect(plants.some((p) => p.cropId === 2 && p.x > 1)).toBe(true);
  });

  it("uses 12 in when a crop has no spacing", () => {
    const plants = layoutPlants([area(1, 1, null, rect(0, 0, 1, 1))], bed);
    expect(plants).toHaveLength(9);
    expect(spacingMetres(null)).toBeCloseTo(0.3048);
  });

  it("counts plants per area", () => {
    const a = area(1, 1, 12, rect(0, 0, 1, 1));
    expect(plantsInArea(layoutPlants([a], bed), a)).toBe(9);
  });
});
