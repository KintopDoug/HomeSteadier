import { describe, expect, it } from "vitest";
import { canAddVertex, canClose, nextPolygonPoint, polygonDraft, selfIntersects } from "./polygonDraw";

const p = (x: number, y: number) => ({ x, y });

describe("nextPolygonPoint", () => {
  it("snaps each coordinate to the step (metric: 10 cm)", () => {
    const pt = nextPolygonPoint([], p(1.04, 2.26), false, "metric");
    expect(pt.x).toBeCloseTo(1, 9);
    expect(pt.y).toBeCloseTo(2.3, 9);
  });

  it("with Shift locks the edge to the previous edge's direction, 45 or 90 degrees", () => {
    const placed = [p(0, 0), p(2, 0)];
    const straight = nextPolygonPoint(placed, p(4, 0.3), true, "metric");
    expect(straight.x).toBeCloseTo(4, 6);
    expect(straight.y).toBeCloseTo(0, 6);
    const square = nextPolygonPoint(placed, p(2.2, 3), true, "metric");
    expect(square.x).toBeCloseTo(2, 6);
    expect(square.y).toBeCloseTo(3, 6);
    const diagonal = nextPolygonPoint(placed, p(4, 2.1), true, "metric");
    expect(diagonal.x - 2).toBeCloseTo(diagonal.y, 6);
  });

  it("with Shift on the first edge locks to the horizontal axes", () => {
    const pt = nextPolygonPoint([p(1, 1)], p(3, 1.4), true, "metric");
    expect(pt.y).toBeCloseTo(1, 6);
  });
});

describe("self intersection", () => {
  const l = [p(0, 0), p(4, 0), p(4, 2), p(2, 2), p(2, 4), p(0, 4)];

  it("accepts an L shape and refuses a bow tie", () => {
    expect(selfIntersects(l)).toBe(false);
    expect(selfIntersects([p(0, 0), p(2, 2), p(2, 0), p(0, 2)])).toBe(true);
  });

  it("refuses a corner whose edge would cross an earlier edge", () => {
    const placed = [p(0, 0), p(4, 0), p(4, 4), p(1, 4)];
    expect(canAddVertex(placed, p(1, -2))).toBe(false); // crosses the first edge
    expect(canAddVertex(placed, p(1, 2))).toBe(true);
  });

  it("refuses repeated corners, folding back and more than 50", () => {
    const placed = [p(0, 0), p(2, 0)];
    expect(canAddVertex(placed, p(2, 0))).toBe(false);
    expect(canAddVertex(placed, p(1, 0))).toBe(false);
    const many = Array.from({ length: 50 }, (_, i) => p(i, i * i));
    expect(canAddVertex(many, p(100, 0))).toBe(false);
  });

  it("only closes with 3 corners and no crossing", () => {
    expect(canClose([p(0, 0), p(2, 0)])).toBe(false);
    expect(canClose([p(0, 0), p(2, 0), p(2, 2)])).toBe(true);
    expect(canClose([p(0, 0), p(2, 2), p(2, 0), p(0, 2)])).toBe(false);
  });
});

describe("polygonDraft", () => {
  it("uses the bounding-box origin as the position and local vertices", () => {
    const draft = polygonDraft([p(3, 5), p(5, 5), p(5, 8)]);
    expect(draft.position).toEqual(p(3, 5));
    expect(draft.shape).toEqual({ kind: "polygon", vertices: [p(0, 0), p(2, 0), p(2, 3)] });
  });
});
