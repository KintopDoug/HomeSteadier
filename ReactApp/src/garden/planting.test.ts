import { describe, expect, it } from "vitest";
import {
  FILL_CIRCLE_CORNERS,
  fillBedShape,
  outlineInsideBed,
  plantCount,
  plantingArea,
  plantingInsideBed,
  toPlantingArea,
  toPlantingRequest,
  translatePlanting,
  type PlantingShape,
} from "./planting";
import type { BedShape } from "./gardenGeometry";

const rect = (x: number, y: number, width: number, length: number): PlantingShape => ({ kind: "rectangle", x, y, width, length });
const bed: BedShape = { kind: "rectangle", width: 2, length: 1 };

describe("planting maths", () => {
  it("measures area and counts plants at the crop spacing", () => {
    expect(plantingArea(rect(0, 0, 1, 0.5))).toBeCloseTo(0.5);
    expect(plantingArea({ kind: "polygon", vertices: [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 2 }] })).toBeCloseTo(2);
    // 12 in spacing = 0.3048 m, one plant per 0.0929 m2
    expect(plantCount(rect(0, 0, 1, 1), 12)).toBe(10);
    expect(plantCount(rect(0, 0, 1, 1), null)).toBeNull();
    expect(plantCount(rect(0, 0, 1, 1), 0)).toBeNull();
  });

  it("accepts areas inside a rectangle bed, including ones touching its edge", () => {
    expect(plantingInsideBed(rect(0, 0, 2, 1), bed)).toBe(true);
    expect(plantingInsideBed(rect(0.5, 0, 1, 0.4), bed)).toBe(true);
    expect(plantingInsideBed(rect(0.6, 0, 1, 0.4), bed)).toBe(false);
  });

  it("checks circle beds by their radius", () => {
    const circle: BedShape = { kind: "circle", radius: 1 };
    expect(plantingInsideBed(rect(0, 0, 1, 1), circle)).toBe(true);
    expect(plantingInsideBed(rect(0, 0, 1.6, 1.6), circle)).toBe(false);
  });

  it("checks concave polygon beds: an area bridging the notch is outside", () => {
    // An L shape: the notch is the top right quadrant.
    const l: BedShape = {
      kind: "polygon",
      vertices: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 2, y: 2 }, { x: 0, y: 2 }],
    };
    expect(plantingInsideBed(rect(0.5, 1.5, 0.8, 0.8), l)).toBe(true);
    expect(plantingInsideBed(rect(1.5, 0.5, 0.8, 0.4), l)).toBe(false);
    // Corners inside, but the edge between them cuts across the notch.
    expect(outlineInsideBed([{ x: 0.9, y: 0.1 }, { x: 1.9, y: 1.9 }, { x: 0.1, y: 1.9 }], l)).toBe(false);
  });

  it("refuses a self-crossing polygon", () => {
    const bow: PlantingShape = { kind: "polygon", vertices: [{ x: -0.5, y: -0.4 }, { x: 0.5, y: 0.4 }, { x: 0.5, y: -0.4 }, { x: -0.5, y: 0.4 }] };
    expect(plantingInsideBed(bow, bed)).toBe(false);
  });

  it("maps the API response and back, rounding float noise", () => {
    const area = toPlantingArea({
      id: 3, gardenBedId: 1, cropTypeId: 7, cropName: "Tomato", spacingInches: 24, shapeType: "rectangle",
      geometry: { x: 0.1, y: 0.2, width: 1, length: 0.5 },
    });
    expect(area).toEqual({ id: 3, bedId: 1, cropTypeId: 7, cropName: "Tomato", spacingInches: 24, shape: rect(0.1, 0.2, 1, 0.5) });
    expect(toPlantingArea({ id: 1, shapeType: "blob" })).toBeNull();
    const request = toPlantingRequest(7, rect(0.30000000000000004, 0, 1.0000000000000002, 0.5));
    expect(request.geometry).toEqual({ x: 0.3, y: 0, width: 1, length: 0.5 });
  });

  it("translates both shapes", () => {
    expect(translatePlanting(rect(0, 0, 1, 1), 0.5, -0.5)).toEqual(rect(0.5, -0.5, 1, 1));
    expect(translatePlanting({ kind: "polygon", vertices: [{ x: 0, y: 0 }] }, 1, 1)).toEqual({ kind: "polygon", vertices: [{ x: 1, y: 1 }] });
  });
});

describe("fillBedShape (#195)", () => {
  it("copies a rectangle bed exactly, centred", () => {
    expect(fillBedShape({ kind: "rectangle", width: 0.762, length: 1.2192 })).toEqual(rect(0, 0, 0.762, 1.2192));
  });

  it("copies a polygon bed's vertices", () => {
    const vertices = [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 0, y: 3 }];
    const shape = fillBedShape({ kind: "polygon", vertices });
    expect(shape).toEqual({ kind: "polygon", vertices });
    if (shape.kind === "polygon") {
      expect(shape.vertices).not.toBe(vertices);
      expect(shape.vertices[0]).not.toBe(vertices[0]);
    }
  });

  it("turns a circle into a polygon with at most 50 corners", () => {
    const shape = fillBedShape({ kind: "circle", radius: 1 });
    expect(shape.kind).toBe("polygon");
    if (shape.kind === "polygon") expect(shape.vertices).toHaveLength(FILL_CIRCLE_CORNERS);
    expect(FILL_CIRCLE_CORNERS).toBeLessThanOrEqual(50);
  });

  it("keeps every circle corner inside the radius after micrometre rounding", () => {
    for (const radius of [0.3, 0.65, 0.7071067811865476, 1, 1.2345678, 2.5, 3.333333, 10]) {
      const bedShape: BedShape = { kind: "circle", radius };
      const request = toPlantingRequest(1, fillBedShape(bedShape));
      for (const v of request.geometry?.vertices ?? []) {
        expect(Number(v.x) ** 2 + Number(v.y) ** 2).toBeLessThanOrEqual(radius * radius);
      }
      expect(plantingInsideBed(fillBedShape(bedShape), bedShape)).toBe(true);
    }
  });

  it("sends a rectangle bed's size unrounded so a >6-decimal bed is not overshot (#209)", () => {
    const wide: BedShape = { kind: "rectangle", width: 1.2345678, length: 0.7654321 };
    const rounded = toPlantingRequest(1, fillBedShape(wide));
    expect(Number(rounded.geometry?.width)).toBeGreaterThan(wide.width); // what the server rejected
    const exact = toPlantingRequest(1, fillBedShape(wide), true);
    expect(exact.geometry).toEqual({ x: 0, y: 0, width: 1.2345678, length: 0.7654321 });
  });

  it("is inside its own bed for every shape", () => {
    const l: BedShape = { kind: "polygon", vertices: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 2, y: 2 }, { x: 0, y: 2 }] };
    for (const b of [bed, l]) expect(plantingInsideBed(fillBedShape(b), b)).toBe(true);
  });
});
