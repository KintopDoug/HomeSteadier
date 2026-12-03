import { describe, expect, it } from "vitest";
import { bedsOverlap, normalizeDegrees, topExtent, type BedPlacement } from "./gardenGeometry";

const rect = (x: number, y: number, width: number, length: number, rotationDeg = 0): BedPlacement => ({
  shape: { kind: "rectangle", width, length },
  position: { x, y },
  rotationDeg,
});
const circle = (x: number, y: number, radius: number): BedPlacement => ({
  shape: { kind: "circle", radius },
  position: { x, y },
  rotationDeg: 0,
});
const poly = (x: number, y: number, vertices: [number, number][], rotationDeg = 0): BedPlacement => ({
  shape: { kind: "polygon", vertices: vertices.map(([vx, vy]) => ({ x: vx, y: vy })) },
  position: { x, y },
  rotationDeg,
});
const square = (s: number): [number, number][] => [[-s, -s], [s, -s], [s, s], [-s, s]];
// A "U" shape (concave), open at the top, spanning -2..2 in x and -2..2 in y.
const uShape: [number, number][] = [[-2, -2], [2, -2], [2, 2], [1, 2], [1, -1], [-1, -1], [-1, 2], [-2, 2]];

describe("rectangle / rectangle", () => {
  it("detects overlap, separation, containment and identical beds", () => {
    expect(bedsOverlap(rect(0, 0, 2, 2), rect(1, 1, 2, 2))).toBe(true);
    expect(bedsOverlap(rect(0, 0, 2, 2), rect(5, 0, 2, 2))).toBe(false);
    expect(bedsOverlap(rect(0, 0, 10, 10), rect(0, 0, 1, 1))).toBe(true);
    expect(bedsOverlap(rect(0, 0, 2, 2), rect(0, 0, 2, 2))).toBe(true);
  });
  it("treats edge and corner contact as not overlapping", () => {
    expect(bedsOverlap(rect(0, 0, 2, 2), rect(2, 0, 2, 2))).toBe(false);
    expect(bedsOverlap(rect(0, 0, 2, 2), rect(2, 2, 2, 2))).toBe(false);
  });
  it("accounts for rotation", () => {
    // A 4 x 0.2 bed rotated 45 degrees reaches about (1.41, 1.41); unrotated it would miss the box at x=2.
    expect(bedsOverlap(rect(0, 0, 4, 0.2, 45), rect(1.5, 1.5, 0.5, 0.5))).toBe(true);
    expect(bedsOverlap(rect(0, 0, 4, 0.2, 0), rect(1.5, 1.5, 0.5, 0.5))).toBe(false);
    // Diamond (rotated square) next to a square: bounding boxes overlap, shapes do not.
    expect(bedsOverlap(rect(0, 0, 2, 2, 45), rect(1.6, 1.6, 1, 1))).toBe(false);
  });
});

describe("circle", () => {
  it("circle / circle", () => {
    expect(bedsOverlap(circle(0, 0, 1), circle(1.5, 0, 1))).toBe(true);
    expect(bedsOverlap(circle(0, 0, 1), circle(2, 0, 1))).toBe(false);
    expect(bedsOverlap(circle(0, 0, 3), circle(0.5, 0, 0.5))).toBe(true);
  });
  it("circle / rectangle, including rotated and corner cases", () => {
    expect(bedsOverlap(circle(0, 0, 1), rect(1.4, 0, 2, 2))).toBe(true);
    expect(bedsOverlap(circle(0, 0, 1), rect(2, 0, 2, 2))).toBe(false); // tangent
    expect(bedsOverlap(circle(0, 0, 1), rect(2, 2, 2, 2))).toBe(false); // near the corner: corner at (1,1) is 1.41 away
    expect(bedsOverlap(circle(0, 0, 5), rect(0, 0, 1, 1))).toBe(true); // circle contains rectangle
    expect(bedsOverlap(circle(0, 0, 0.2), rect(0, 0, 10, 10))).toBe(true); // rectangle contains circle
    expect(bedsOverlap(circle(2.6, 0, 1), rect(0, 0, 2, 2, 45))).toBe(false); // diamond tip at 1.41
    expect(bedsOverlap(circle(2.3, 0, 1), rect(0, 0, 2, 2, 45))).toBe(true);
  });
  it("circle / polygon, including a concave notch", () => {
    expect(bedsOverlap(circle(3, 0, 1), poly(0, 0, square(2)))).toBe(false); // tangent at x=2
    expect(bedsOverlap(circle(2.5, 0, 1), poly(0, 0, square(2)))).toBe(true);
    expect(bedsOverlap(circle(0, 0.5, 0.4), poly(0, 0, uShape))).toBe(false); // sits in the U's hollow
    expect(bedsOverlap(circle(0, 0.5, 1.2), poly(0, 0, uShape))).toBe(true);
  });
});

describe("polygon", () => {
  it("polygon / polygon", () => {
    expect(bedsOverlap(poly(0, 0, square(1)), poly(1, 1, square(1)))).toBe(true);
    expect(bedsOverlap(poly(0, 0, square(1)), poly(2, 0, square(1)))).toBe(false);
    expect(bedsOverlap(poly(0, 0, square(1)), poly(0, 0, square(1)))).toBe(true);
    expect(bedsOverlap(poly(0, 0, square(3)), poly(0, 0, square(1)))).toBe(true);
  });
  it("concave polygons: fits in the hollow without overlapping, overlaps when it reaches a prong", () => {
    expect(bedsOverlap(poly(0, 0, uShape), rect(0, 1, 1, 1))).toBe(false);
    expect(bedsOverlap(poly(0, 0, uShape), rect(1.5, 0, 0.5, 0.5))).toBe(true);
    expect(bedsOverlap(poly(0, 0, uShape), rect(0, 1, 3, 0.5))).toBe(true); // bridges across both prongs
  });
  it("polygon / rectangle with rotation", () => {
    const tri: [number, number][] = [[-1, 1], [1, 1], [0, -1]];
    expect(bedsOverlap(poly(0, 0, tri, 90), rect(1.2, 0, 1, 1))).toBe(true);
    expect(bedsOverlap(poly(0, 0, tri, 90), rect(3, 0, 1, 1))).toBe(false);
    expect(bedsOverlap(poly(5, 5, tri, 180), rect(0, 0, 1, 1))).toBe(false);
  });
  it("degenerate polygons never overlap", () => {
    expect(bedsOverlap(poly(0, 0, [[0, 0], [1, 1]]), rect(0, 0, 4, 4))).toBe(false);
  });
});

describe("helpers", () => {
  it("normalizeDegrees wraps into [0, 360)", () => {
    expect(normalizeDegrees(-15)).toBe(345);
    expect(normalizeDegrees(360)).toBe(0);
    expect(normalizeDegrees(375)).toBe(15);
  });
  it("topExtent is the distance from the origin to the top of the outline", () => {
    expect(topExtent({ kind: "rectangle", width: 2, length: 4 })).toBe(2);
    expect(topExtent({ kind: "circle", radius: 1.5 })).toBe(1.5);
  });
});
