import { describe, expect, it } from "vitest";
import type { BedPlacement } from "./gardenGeometry";
import { MAX_SCALE, MIN_SCALE } from "./gardenGeometry";
import { MIN_TICK_PX, dragRulerEnd, lockAngle, moveRuler, rotateRuler, rulerLength, rulerTicks, snapRulerStart, tickPlan, uprightAngleDeg } from "./ruler";
import { METRES_PER_INCH } from "./units";

describe("ruler length and angle", () => {
  it("measures the straight-line length", () => {
    expect(rulerLength({ x: 1, y: 1 }, { x: 4, y: 5 })).toBe(5);
  });

  it("locks to the nearest 0, 45 or 90 degrees and keeps the distance", () => {
    const s = { x: 1, y: 1 };
    expect(lockAngle(s, { x: 5, y: 1.5 })).toEqual({ x: 1 + Math.hypot(4, 0.5), y: 1 });
    const d = lockAngle(s, { x: 4, y: 3.4 });
    expect(d.x - 1).toBeCloseTo(d.y - 1, 9);
    expect(Math.hypot(d.x - 1, d.y - 1)).toBeCloseTo(Math.hypot(3, 2.4), 9);
    const v = lockAngle(s, { x: 1.2, y: -4 });
    expect(v.x).toBeCloseTo(1, 9);
    expect(v.y).toBeLessThan(1);
  });

  it("keeps label text upright", () => {
    expect(uprightAngleDeg({ x: 0, y: 0 }, { x: -1, y: 0 })).toBe(0);
    expect(uprightAngleDeg({ x: 0, y: 0 }, { x: 1, y: 1 })).toBeCloseTo(45, 9);
    expect(uprightAngleDeg({ x: 0, y: 0 }, { x: -1, y: -1 })).toBeCloseTo(45, 9);
  });
});

describe("tick spacing", () => {
  it.each(["imperial", "metric"] as const)("never crowds ticks, %s, at min and max zoom", (system) => {
    for (const scale of [MIN_SCALE, 100, MAX_SCALE]) {
      const plan = tickPlan(scale, system);
      expect(plan.minor * scale).toBeGreaterThanOrEqual(MIN_TICK_PX);
      expect(plan.major).toBeGreaterThanOrEqual(plan.minor);
    }
  });

  it("uses inches at maximum imperial zoom and larger units at minimum", () => {
    expect(tickPlan(MAX_SCALE, "imperial").minor).toBeCloseTo(METRES_PER_INCH, 9);
    expect(tickPlan(MAX_SCALE, "imperial").major).toBeCloseTo(6 * METRES_PER_INCH, 9);
    expect(tickPlan(MIN_SCALE, "imperial").minor).toBeCloseTo(60 * METRES_PER_INCH, 9);
  });

  it("uses centimetres at maximum metric zoom and larger units at minimum", () => {
    expect(tickPlan(MAX_SCALE, "metric").minor).toBe(0.01);
    expect(tickPlan(MIN_SCALE, "metric").minor).toBe(0.5);
    expect(tickPlan(MIN_SCALE, "metric").major).toBe(1);
  });

  it("marks every major unit with a longer tick and leaves out the ends", () => {
    const ticks = rulerTicks(1, { minor: 0.1, major: 0.5 });
    expect(ticks.map((t) => t.major)).toEqual([false, false, false, false, true, false, false, false, false]);
    expect(ticks[0].at).toBeCloseTo(0.1, 9);
  });
});

const rect: BedPlacement = { shape: { kind: "rectangle", width: 4, length: 2 }, position: { x: 0, y: 0 }, rotationDeg: 0 };
const rotated: BedPlacement = { ...rect, rotationDeg: 90 }; // spans x -1..1, y -2..2
const circle: BedPlacement = { shape: { kind: "circle", radius: 1 }, position: { x: 10, y: 0 }, rotationDeg: 0 };
const polygon: BedPlacement = {
  shape: { kind: "polygon", vertices: [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 2 }] },
  position: { x: 20, y: 0 },
  rotationDeg: 0,
};

describe("snapping the start to a bed edge", () => {
  const scale = 100; // 10 px = 0.1 m

  it("snaps a rectangle's edge from outside and inside", () => {
    const outside = snapRulerStart({ x: 2.05, y: 0.3 }, [rect], scale);
    expect(outside.snapped).toBe(true);
    expect(outside.point.x).toBeCloseTo(2, 9);
    expect(outside.point.y).toBeCloseTo(0.3, 9);
    const inside = snapRulerStart({ x: 1.95, y: 0.3 }, [rect], scale);
    expect(inside.snapped).toBe(true);
    expect(inside.point.x).toBeCloseTo(2, 9);
  });

  it("snaps a rotated rectangle", () => {
    const r = snapRulerStart({ x: 0.3, y: 2.06 }, [rotated], scale);
    expect(r.snapped).toBe(true);
    expect(r.point.x).toBeCloseTo(0.3, 9);
    expect(r.point.y).toBeCloseTo(2, 9);
    expect(snapRulerStart({ x: 2.05, y: 0.3 }, [rotated], scale).snapped).toBe(false);
  });

  it("snaps a circle", () => {
    const r = snapRulerStart({ x: 11.07, y: 0 }, [circle], scale);
    expect(r.snapped).toBe(true);
    expect(r.point.x).toBeCloseTo(11, 9);
  });

  it("snaps a polygon, including its slanted edge", () => {
    const r = snapRulerStart({ x: 21.05, y: 1.05 }, [polygon], scale);
    expect(r.snapped).toBe(true);
    expect(r.point.x).toBeCloseTo(21, 9);
    expect(r.point.y).toBeCloseTo(1, 9);
  });

  it("stays put beyond 10 px and in the middle of a bed", () => {
    const far = { x: 2.2, y: 0.3 };
    expect(snapRulerStart(far, [rect], scale)).toEqual({ point: far, snapped: false });
    const middle = { x: 0.1, y: 0.1 };
    expect(snapRulerStart(middle, [rect], scale)).toEqual({ point: middle, snapped: false });
  });

  it("measures the range in screen pixels, so zooming changes it", () => {
    expect(snapRulerStart({ x: 2.5, y: 0 }, [rect], 100).snapped).toBe(false);
    expect(snapRulerStart({ x: 2.5, y: 0 }, [rect], 20).snapped).toBe(true);
  });

  it("picks the nearest edge across beds", () => {
    const a: BedPlacement = { ...rect, position: { x: 0, y: 0 } }; // right edge x = 2
    const b: BedPlacement = { ...rect, position: { x: 4.09, y: 0 } }; // left edge x = 2.09
    const r = snapRulerStart({ x: 2.06, y: 0 }, [a, b], scale);
    expect(r.point.x).toBeCloseTo(2.09, 9);
  });
});

describe("editing a placed ruler", () => {
  const r = { id: 1, start: { x: 0, y: 0 }, end: { x: 4, y: 0 } };

  it("moves without changing length or angle", () => {
    const m = moveRuler(r, { x: 2, y: 3 });
    expect(m.start).toEqual({ x: 2, y: 3 });
    expect(m.end).toEqual({ x: 6, y: 3 });
    expect(rulerLength(m.start, m.end)).toBe(4);
  });

  it("drags one end and leaves the other", () => {
    const { ruler, snapped } = dragRulerEnd(r, "end", { x: 3, y: 4 }, [], 100);
    expect(snapped).toBe(false);
    expect(ruler.start).toEqual({ x: 0, y: 0 });
    expect(ruler.end).toEqual({ x: 3, y: 4 });
    const s = dragRulerEnd(r, "start", { x: -1, y: 0 }, [], 100).ruler;
    expect(s.end).toEqual({ x: 4, y: 0 });
    expect(s.start).toEqual({ x: -1, y: 0 });
  });

  it("locks a dragged end to 45 degrees from the fixed end", () => {
    const e = dragRulerEnd(r, "end", { x: 3, y: 3.2 }, [], 100, true).ruler.end;
    expect(e.x).toBeCloseTo(e.y, 9);
  });

  it("snaps a dragged end to a bed edge", () => {
    const bed: BedPlacement = { shape: { kind: "rectangle", width: 2, length: 2 }, position: { x: 10, y: 0 }, rotationDeg: 0 };
    const out = dragRulerEnd(r, "end", { x: 8.98, y: 0.5 }, [bed], 100);
    expect(out.snapped).toBe(true);
    expect(out.ruler.end.x).toBeCloseTo(9, 9);
  });

  it("rotates about the centre keeping length", () => {
    // handle faces up on screen (negative y) for a rightward ruler
    const up = rotateRuler(r, { x: 2, y: -5 });
    expect(up.start.x).toBeCloseTo(0, 9);
    expect(up.end.x).toBeCloseTo(4, 9);
    // handle turned to face right: the ruler becomes vertical, about the same centre
    const right = rotateRuler(r, { x: 7, y: 0 });
    expect(right.start.x).toBeCloseTo(2, 9);
    expect(right.start.y).toBeCloseTo(-2, 9);
    expect(right.end.y).toBeCloseTo(2, 9);
    const turned = rotateRuler(r, { x: 7, y: -4 });
    expect(rulerLength(turned.start, turned.end)).toBeCloseTo(4, 9);
    expect((turned.start.x + turned.end.x) / 2).toBeCloseTo(2, 9);
  });

  it("locks rotation to 0, 45 and 90 degrees", () => {
    const t = rotateRuler(r, { x: 2 + 1, y: -5 }, true); // handle ~ 11 degrees off vertical -> snaps to horizontal
    expect(t.start.y).toBeCloseTo(0, 9);
    expect(t.end.y).toBeCloseTo(0, 9);
    const d = rotateRuler(r, { x: 2 + 5, y: -5.5 }, true);
    expect(d.end.x - d.start.x).toBeCloseTo(d.end.y - d.start.y, 9);
  });
});
