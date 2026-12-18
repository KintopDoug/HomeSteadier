import { describe, expect, it } from "vitest";
import { CAMERA_MIN_PAN_SPEED, stepCamera, type CameraLimits, type CameraPose } from "./garden3d";

const limits: CameraLimits = { minDistance: 1, maxDistance: 50, minPolar: 0.05, maxPolar: Math.PI / 2 - 0.06 };
/** Camera due south of the target (+z), 45° up, 10 m away. */
const pose = (): CameraPose => ({ target: { x: 0, y: 0, z: 0 }, position: { x: 0, y: 10 * Math.SQRT1_2, z: 10 * Math.SQRT1_2 } });
const keys = (...codes: string[]) => new Set(codes);
const dist = (p: CameraPose) => Math.hypot(p.position.x - p.target.x, p.position.y - p.target.y, p.position.z - p.target.z);

describe("stepCamera", () => {
  it("does nothing with no camera key held (Shift alone included)", () => {
    expect(stepCamera(pose(), keys(), 0.1, limits)).toBeNull();
    expect(stepCamera(pose(), keys("ShiftLeft"), 0.1, limits)).toBeNull();
  });

  it("Up moves forward along the ground, carrying the target and keeping the angle", () => {
    const next = stepCamera(pose(), keys("ArrowUp"), 0.1, limits)!;
    expect(next.target.z).toBeLessThan(0); // forward = north, towards -z
    expect(next.target.x).toBeCloseTo(0, 9);
    expect(next.target.y).toBe(0);
    expect(next.position.z - next.target.z).toBeCloseTo(10 * Math.SQRT1_2, 6);
    expect(dist(next)).toBeCloseTo(10, 6);
  });

  it("Down moves back and Left/Right slide sideways", () => {
    expect(stepCamera(pose(), keys("ArrowDown"), 0.1, limits)!.target.z).toBeGreaterThan(0);
    expect(stepCamera(pose(), keys("ArrowRight"), 0.1, limits)!.target.x).toBeGreaterThan(0);
    expect(stepCamera(pose(), keys("ArrowLeft"), 0.1, limits)!.target.x).toBeLessThan(0);
  });

  it("pans faster when further away, but never slower than the minimum", () => {
    const far = stepCamera(pose(), keys("ArrowUp"), 1, limits)!;
    expect(-far.target.z).toBeCloseTo(8, 6); // 0.8 of 10 m
    const near: CameraPose = { target: { x: 0, y: 0, z: 0 }, position: { x: 0, y: 1, z: 0.5 } };
    expect(-stepCamera(near, keys("ArrowUp"), 1, limits)!.target.z).toBeCloseTo(CAMERA_MIN_PAN_SPEED, 6);
  });

  it("W/A/S/D move exactly like the arrow keys, with or without Shift", () => {
    for (const [letter, arrow] of [["KeyW", "ArrowUp"], ["KeyA", "ArrowLeft"], ["KeyS", "ArrowDown"], ["KeyD", "ArrowRight"]]) {
      expect(stepCamera(pose(), keys(letter), 0.1, limits)).toEqual(stepCamera(pose(), keys(arrow), 0.1, limits));
      expect(stepCamera(pose(), keys("ShiftLeft", letter), 0.1, limits)).toEqual(stepCamera(pose(), keys("ShiftLeft", arrow), 0.1, limits));
    }
  });

  it("opposite keys cancel out, even across arrows and letters", () => {
    expect(stepCamera(pose(), keys("ArrowUp", "KeyS"), 0.1, limits)).toBeNull();
  });

  it("Shift+Right turns the view right around a fixed target", () => {
    const next = stepCamera(pose(), keys("ShiftLeft", "ArrowRight"), 0.1, limits)!;
    expect(next.target).toEqual({ x: 0, y: 0, z: 0 });
    // Looking north from the south, turning right swings the camera to the west (-x) of the target.
    expect(next.position.x).toBeLessThan(0);
    expect(dist(next)).toBeCloseTo(10, 6);
  });

  it("Shift+Up tilts the camera higher, within the limits", () => {
    const up = stepCamera(pose(), keys("ShiftRight", "ArrowUp"), 0.1, limits)!;
    expect(up.position.y).toBeGreaterThan(pose().position.y);
    const top = stepCamera(pose(), keys("ShiftRight", "ArrowUp"), 10, limits)!;
    expect(Math.acos(top.position.y / dist(top))).toBeCloseTo(limits.minPolar, 6);
    const low = stepCamera(pose(), keys("ShiftRight", "ArrowDown"), 10, limits)!;
    expect(Math.acos(low.position.y / dist(low))).toBeCloseTo(limits.maxPolar, 6);
  });

  it("+ zooms in and - zooms out, clamped to the distance limits", () => {
    expect(dist(stepCamera(pose(), keys("Equal"), 0.5, limits)!)).toBeLessThan(10);
    expect(dist(stepCamera(pose(), keys("NumpadSubtract"), 0.5, limits)!)).toBeGreaterThan(10);
    expect(dist(stepCamera(pose(), keys("NumpadAdd"), 100, limits)!)).toBeCloseTo(limits.minDistance, 6);
    expect(dist(stepCamera(pose(), keys("Minus"), 100, limits)!)).toBeCloseTo(limits.maxDistance, 6);
  });
});
