import { describe, expect, it } from "vitest";
import { polygonEdgeLengths, rotatePoint } from "./gardenGeometry";


describe("polygonEdgeLengths", () => {
  const rectLike = [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 2 }, { x: 0, y: 2 }];
  const lShape = [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 1 }, { x: 1, y: 1 }, { x: 1, y: 3 }, { x: 0, y: 3 }];

  it("measures a rectangle-like polygon including the closing side", () => {
    expect(polygonEdgeLengths(rectLike)).toEqual([4, 2, 4, 2]);
  });

  it("measures an L-shape", () => {
    expect(polygonEdgeLengths(lShape)).toEqual([4, 1, 3, 2, 1, 3]);
  });

  it("is unchanged by rotating the polygon", () => {
    const rotated = rectLike.map((p) => rotatePoint(p, 37));
    polygonEdgeLengths(rotated).forEach((l, i) => expect(l).toBeCloseTo([4, 2, 4, 2][i], 9));
  });

  it("returns nothing for fewer than two vertices", () => {
    expect(polygonEdgeLengths([])).toEqual([]);
    expect(polygonEdgeLengths([{ x: 1, y: 1 }])).toEqual([]);
  });
});
