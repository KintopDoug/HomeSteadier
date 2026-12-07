import { describe, expect, it } from "vitest";
import { bedLabelPoint, polygonLabelPoint, worldOutline, type BedPlacement, type Point } from "./gardenGeometry";

// L shape: a 4x1 bar along the bottom plus a 1x4 bar up the left side. Bounding-box centre (2,2) is in the notch.
const L: Point[] = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 3 },
  { x: 4, y: 3 },
  { x: 4, y: 4 },
  { x: 0, y: 4 },
];

const inside = (p: Point, poly: Point[]) => {
  let r = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) r = !r;
  }
  return r;
};

describe("bed label point", () => {
  it("places an L-shaped polygon's name inside the shape, not in the notch", () => {
    const p = polygonLabelPoint(L);
    expect(inside(p, L)).toBe(true);
    expect(inside({ x: 2, y: 2 }, L)).toBe(false); // the bounding-box centre is in the notch
  });

  it("stays inside a rotated, moved L-shaped bed", () => {
    const bed: BedPlacement = { shape: { kind: "polygon", vertices: L }, position: { x: 10, y: 5 }, rotationDeg: 130 };
    expect(inside(bedLabelPoint(bed), worldOutline(bed)!)).toBe(true);
  });

  it("centres a square polygon", () => {
    const p = polygonLabelPoint([{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 2 }, { x: 0, y: 2 }]);
    expect(p.x).toBeCloseTo(1, 1);
    expect(p.y).toBeCloseTo(1, 1);
  });

  it("keeps rectangle and circle names at their position", () => {
    const position = { x: 3, y: 4 };
    expect(bedLabelPoint({ shape: { kind: "rectangle", width: 2, length: 2 }, position, rotationDeg: 30 })).toEqual(position);
    expect(bedLabelPoint({ shape: { kind: "circle", radius: 1 }, position, rotationDeg: 0 })).toEqual(position);
  });

  it("still returns a point for a degenerate polygon", () => {
    expect(polygonLabelPoint([{ x: 1, y: 1 }, { x: 2, y: 2 }])).toEqual({ x: 1, y: 1 });
  });
});
