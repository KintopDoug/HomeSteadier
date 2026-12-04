import { describe, expect, it } from "vitest";
import type { BedPlacement } from "./gardenGeometry";
import { dragHandle, insertVertex, nearestEdge, removeVertexAt, shapeHandles } from "./shapeEdit";

const rect = (rotationDeg = 0): BedPlacement => ({
  shape: { kind: "rectangle", width: 2, length: 1 },
  position: { x: 10, y: 10 },
  rotationDeg,
});
const square: BedPlacement = {
  shape: { kind: "polygon", vertices: [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 2 }, { x: 0, y: 2 }] },
  position: { x: 0, y: 0 },
  rotationDeg: 0,
};

describe("shapeEdit", () => {
  it("a rectangle has eight handles, a circle one, a polygon one per corner", () => {
    expect(shapeHandles(rect())).toHaveLength(8);
    expect(shapeHandles({ shape: { kind: "circle", radius: 1 }, position: { x: 0, y: 0 }, rotationDeg: 0 })).toHaveLength(1);
    expect(shapeHandles(square)).toHaveLength(4);
  });

  it("dragging the right edge snaps the width and keeps the left edge fixed", () => {
    const next = dragHandle(rect(), { kind: "rect", sx: 1, sy: 0 }, { x: 12.43, y: 10 }, "metric")!;
    expect(next.shape).toEqual({ kind: "rectangle", width: 3.4, length: 1 });
    expect(next.position.x).toBeCloseTo(10.7, 9); // left edge stays at 9
    expect(next.position.y).toBe(10);
  });

  it("resizes along the bed's own axes when it is rotated", () => {
    // Rotated 90 degrees clockwise, the bed's +x edge points down the screen (+y).
    const next = dragHandle(rect(90), { kind: "rect", sx: 1, sy: 0 }, { x: 10, y: 12.5 }, "metric")!;
    expect(next.shape).toMatchObject({ width: 3.5 });
  });

  it("never lets a dimension reach zero", () => {
    const next = dragHandle(rect(), { kind: "rect", sx: 1, sy: 0 }, { x: 0, y: 10 }, "metric")!;
    expect((next.shape as { width: number }).width).toBeCloseTo(0.1, 9);
  });

  it("dragging the radius handle snaps the radius", () => {
    const circle: BedPlacement = { shape: { kind: "circle", radius: 1 }, position: { x: 0, y: 0 }, rotationDeg: 0 };
    const next = dragHandle(circle, { kind: "radius" }, { x: 1.76, y: 0 }, "metric")!;
    expect(next.shape).toEqual({ kind: "circle", radius: 1.8 });
  });

  it("drags a polygon corner to the snapped point, and refuses a drag that makes edges cross", () => {
    const next = dragHandle(square, { kind: "vertex", index: 2 }, { x: 3.04, y: 2.96 }, "metric")!;
    expect((next.shape as { vertices: unknown[] }).vertices[2]).toEqual({ x: 3, y: 3 });
    // Pulling corner 2 across the opposite corner turns the square into a bow tie.
    expect(dragHandle(square, { kind: "vertex", index: 2 }, { x: -1, y: 1 }, "metric")).toBeNull();
  });

  it("finds the nearest edge and inserts a corner there", () => {
    const hit = nearestEdge((square.shape as { vertices: { x: number; y: number }[] }).vertices, { x: 1, y: 0.03 }, 0.1)!;
    expect(hit.index).toBe(0);
    const shape = insertVertex(square.shape, hit.index, hit.point)!;
    expect((shape as { vertices: unknown[] }).vertices).toHaveLength(5);
    expect(nearestEdge((square.shape as { vertices: { x: number; y: number }[] }).vertices, { x: 1, y: 1 }, 0.1)).toBeNull();
  });

  it("removes a corner but keeps at least three", () => {
    const four = removeVertexAt(square.shape, 3)!;
    expect((four as { vertices: unknown[] }).vertices).toHaveLength(3);
    expect(removeVertexAt(four, 0)).toBeNull();
  });
});
