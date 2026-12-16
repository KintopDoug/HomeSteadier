import { describe, expect, it } from "vitest";
import type { BedShape, Point } from "./gardenGeometry";
import { plantingInsideBed } from "./planting";
import { snapPlantingMove, snapPlantingPoint } from "./plantingSnap";
import { METRES_PER_INCH } from "./units";

const inch = (n: number) => n * METRES_PER_INCH;
const near = (p: Point, x: number, y: number) => {
  expect(p.x).toBeCloseTo(x, 9);
  expect(p.y).toBeCloseTo(y, 9);
};

describe("snapPlantingPoint on a rectangle bed", () => {
  const odd: BedShape = { kind: "rectangle", width: inch(30), length: inch(48) }; // 5 steps x 8 steps
  it("reaches an edge that falls between grid points (odd width)", () => {
    near(snapPlantingPoint({ x: inch(-15), y: inch(-24) }, odd, "imperial"), inch(-15), inch(-24));
    near(snapPlantingPoint({ x: inch(14), y: inch(23) }, odd, "imperial"), inch(15), inch(24));
    // The old behaviour stopped at 12 in.
    near(snapPlantingPoint({ x: inch(13.6), y: 0 }, odd, "imperial"), inch(15), 0);
  });
  it("still snaps to the grid in the interior, and next to the edge when the grid is nearer", () => {
    near(snapPlantingPoint({ x: inch(7), y: inch(5) }, odd, "imperial"), inch(6), inch(6));
    near(snapPlantingPoint({ x: inch(12.4), y: 0 }, odd, "imperial"), inch(12), 0);
  });
  it("clamps a point just past the edge but leaves one well past it on the grid (so it is refused)", () => {
    near(snapPlantingPoint({ x: inch(16), y: 0 }, odd, "imperial"), inch(15), 0);
    const far = snapPlantingPoint({ x: inch(30), y: 0 }, odd, "imperial");
    expect(plantingInsideBed({ kind: "rectangle", x: far.x / 2, y: 0, width: far.x, length: 0.1 }, odd)).toBe(false);
  });
  it("works for metric and for even widths", () => {
    const metric: BedShape = { kind: "rectangle", width: 1.3, length: 1 };
    near(snapPlantingPoint({ x: 0.64, y: 0.5 }, metric, "metric"), 0.65, 0.5);
    near(snapPlantingPoint({ x: -0.7, y: -0.42 }, metric, "metric"), -0.65, -0.4);
    const even: BedShape = { kind: "rectangle", width: inch(48), length: inch(48) };
    near(snapPlantingPoint({ x: inch(23), y: inch(-24) }, even, "imperial"), inch(24), inch(-24));
  });
});

describe("snapPlantingPoint on circle and polygon beds", () => {
  it("lands on the rim of a circle and never outside it", () => {
    const circle: BedShape = { kind: "circle", radius: 0.65 };
    for (let deg = 0; deg < 360; deg += 7) {
      const a = (deg * Math.PI) / 180;
      const p = snapPlantingPoint({ x: 0.64 * Math.cos(a), y: 0.64 * Math.sin(a) }, circle, "metric");
      expect(p.x * p.x + p.y * p.y).toBeLessThanOrEqual(0.65 * 0.65);
      expect(Math.hypot(p.x, p.y)).toBeGreaterThan(0.63);
    }
    near(snapPlantingPoint({ x: 0.64, y: 0 }, circle, "metric"), 0.65, 0);
    // Inside: grid.
    near(snapPlantingPoint({ x: 0.21, y: 0.12 }, circle, "metric"), 0.2, 0.1);
  });
  it("snaps to the corners and slanted edges of a polygon bed, inside the outline", () => {
    const tri: BedShape = { kind: "polygon", vertices: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 0, y: 3 }] };
    near(snapPlantingPoint({ x: 3.97, y: 0.03 }, tri, "metric"), 4, 0);
    const edge = snapPlantingPoint({ x: 2.01, y: 1.52 }, tri, "metric");
    // On the hypotenuse 3x + 4y = 12, to within a micrometre, and not past it.
    expect(Math.abs(3 * edge.x + 4 * edge.y - 12)).toBeLessThan(1e-5);
    expect(plantingInsideBed({ kind: "polygon", vertices: [{ x: 0.1, y: 0.1 }, { x: 0.1, y: 0.2 }, edge] }, tri)).toBe(true);
    near(snapPlantingPoint({ x: 1.01, y: 0.52 }, tri, "metric"), 1, 0.5);
  });
});

describe("snapPlantingMove", () => {
  const bed: BedShape = { kind: "rectangle", width: inch(30), length: inch(48) };
  const bounds = { minX: inch(-12), maxX: inch(0), minY: inch(-6), maxY: inch(6) };
  it("slides flush against an edge that is off the grid", () => {
    near(snapPlantingMove({ x: inch(14.5), y: 0 }, bounds, bed, "imperial"), inch(15), 0);
    near(snapPlantingMove({ x: inch(-2.5), y: 0 }, bounds, bed, "imperial"), inch(-3), 0);
  });
  it("snaps to the grid away from the edges", () => {
    near(snapPlantingMove({ x: inch(5), y: inch(7) }, bounds, bed, "imperial"), inch(6), inch(6));
  });
});
