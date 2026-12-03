import { describe, expect, it } from "vitest";
import { circleTool, rectangleTool } from "./drawing";
import { METRES_PER_INCH } from "./units";

describe("rectangleTool", () => {
  it("snaps a drag to 6 in steps (imperial) and centres the bed", () => {
    const draft = rectangleTool.fromDrag({ x: 0.01, y: 0.02 }, { x: 1.2, y: 0.7 }, "imperial")!;
    const step = 6 * METRES_PER_INCH;
    expect(draft.shape).toEqual({ kind: "rectangle", width: expect.closeTo(8 * step, 9), length: expect.closeTo(5 * step, 9) });
    expect(draft.position.x).toBeCloseTo(4 * step, 9);
  });

  it("snaps to 10 cm (metric) and works dragging up and left", () => {
    const draft = rectangleTool.fromDrag({ x: 2, y: 1 }, { x: 0.52, y: 0.26 }, "metric")!;
    expect(draft.shape).toMatchObject({ width: expect.closeTo(1.5, 9), length: expect.closeTo(0.7, 9) });
    expect(draft.position.x).toBeCloseTo(1.25, 9);
    expect(draft.position.y).toBeCloseTo(0.65, 9);
  });

  it("ignores a drag under one step on either axis", () => {
    expect(rectangleTool.fromDrag({ x: 0, y: 0 }, { x: 0.04, y: 2 }, "metric")).toBeNull();
    expect(rectangleTool.fromDrag({ x: 0, y: 0 }, { x: 2, y: 0.04 }, "metric")).toBeNull();
  });

  it("keeps a drag of exactly one step", () => {
    expect(rectangleTool.fromDrag({ x: 0, y: 0 }, { x: 0.1, y: 0.1 }, "metric")).not.toBeNull();
  });
});

describe("circleTool", () => {
  it("makes the diameter twice the drag distance, snapped, centred on the start", () => {
    const draft = circleTool.fromDrag({ x: 1, y: 1 }, { x: 1.53, y: 1 }, "metric")!;
    expect(draft.shape).toEqual({ kind: "circle", radius: expect.closeTo(0.55, 9) });
    expect(draft.position).toEqual({ x: expect.closeTo(1, 9), y: expect.closeTo(1, 9) });
  });

  it("measures along any direction", () => {
    const draft = circleTool.fromDrag({ x: 0, y: 0 }, { x: 0.3, y: 0.4 }, "metric")!;
    expect(draft.shape).toMatchObject({ radius: expect.closeTo(0.5, 9) });
  });

  it("ignores a drag under half a step and keeps exactly one step of diameter", () => {
    expect(circleTool.fromDrag({ x: 0, y: 0 }, { x: 0.02, y: 0 }, "metric")).toBeNull();
    expect(circleTool.fromDrag({ x: 0, y: 0 }, { x: 0.05, y: 0 }, "metric")).not.toBeNull();
  });

  it("snaps to 6 in steps (imperial)", () => {
    const draft = circleTool.fromDrag({ x: 0, y: 0 }, { x: 0.3, y: 0 }, "imperial")!;
    expect(draft.shape).toMatchObject({ radius: expect.closeTo(2 * 6 * METRES_PER_INCH, 9) });
  });
});
