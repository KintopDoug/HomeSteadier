import { beforeEach, describe, expect, it, vi } from "vitest";
import { GardenApi } from "../api/GardenApi";
import { session } from "../stores/SessionStore";
import { GardenViewModel } from "./GardenViewModel";

vi.mock("../api/GardenApi", () => ({
  GardenApi: { updateBedAsync: vi.fn(), getForFarmAsync: vi.fn(), getBedsAsync: vi.fn() },
}));

const update = vi.mocked(GardenApi.updateBedAsync);

const bed = (id: number, x: number, y: number) => ({
  id,
  name: `Bed ${id}`,
  shapeType: "rectangle",
  geometry: { width: 2, length: 1 },
  sunlightHours: 6,
  positionX: x,
  positionY: y,
  rotationDeg: 0,
});

const makeVm = async (beds = [bed(1, 0, 0)]) => {
  vi.mocked(GardenApi.getForFarmAsync).mockResolvedValue({ id: 5 });
  vi.mocked(GardenApi.getBedsAsync).mockResolvedValue(beds);
  const vm = new GardenViewModel(1);
  await vm.initialize();
  vm.viewport = { scale: 100, offsetX: 0, offsetY: 0 }; // 1 px = 1 cm
  return vm;
};

const flush = () => new Promise((r) => setTimeout(r, 0));

describe("moving and rotating beds", () => {
  beforeEach(() => {
    update.mockReset();
    update.mockResolvedValue({});
    session.signIn({ token: "t", user: { id: 1, unitSystem: "metric" } });
  });

  it("selects on pointer down, snaps the move to the unit step and saves when the drag ends", async () => {
    const vm = await makeVm();
    vm.beginMove(1, 1, "mouse", 0, { x: 10, y: 10 });
    expect(vm.selectedBedId).toBe(1);
    expect(vm.pointerDown(1, "mouse", 0, { x: 10, y: 10 })).toBe(true);
    vm.pointerMove(1, { x: 163, y: 54 }); // +1.53 m, +0.44 m -> 1.5 m, 0.4 m
    expect(vm.selectedBed!.placement.position.x).toBeCloseTo(1.5, 9);
    expect(vm.selectedBed!.placement.position.y).toBeCloseTo(0.4, 9);
    expect(update).not.toHaveBeenCalled();
    vm.pointerUp(1);
    expect(vm.bedSaveStatus).toBe("saving");
    await flush();
    expect(update).toHaveBeenCalledWith(5, 1, expect.objectContaining({ positionX: 1.5, positionY: expect.closeTo(0.4, 9), name: "Bed 1", shapeType: "rectangle" }));
    expect(vm.bedSaveStatus).toBe("saved");
    expect(vm.changes).toHaveLength(1);
    expect(vm.changes[0].before.position).toEqual({ x: 0, y: 0 });
  });

  it.each(["select", "rectangle", "circle", "polygon"] as const)("a single finger moves a bed with the %s tool", async (tool) => {
    const vm = await makeVm();
    vm.setTool(tool);
    vm.beginMove(1, 1, "touch", 0, { x: 10, y: 10 });
    vm.pointerDown(1, "touch", 0, { x: 10, y: 10 });
    expect(vm.drawing).toBeNull();
    vm.pointerMove(1, { x: 110, y: 10 });
    expect(vm.selectedBed!.placement.position.x).toBeCloseTo(1, 9);
    vm.pointerUp(1);
    await flush();
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("a cancelled touch move leaves no interaction behind", async () => {
    const vm = await makeVm();
    vm.beginMove(1, 1, "touch", 0, { x: 10, y: 10 });
    vm.pointerDown(1, "touch", 0, { x: 10, y: 10 });
    vm.pointerMove(1, { x: 110, y: 10 });
    vm.pointerUp(1, true);
    expect(vm.isGesturing).toBe(false);
    expect(vm.selectedBed!.placement.position.x).toBe(0);
  });

  it("a second finger turns a touch move into a pinch", async () => {
    const vm = await makeVm();
    vm.beginMove(1, 1, "touch", 0, { x: 10, y: 10 });
    vm.pointerDown(1, "touch", 0, { x: 10, y: 10 });
    vm.pointerDown(2, "touch", 0, { x: 60, y: 60 });
    expect(vm.isGesturing).toBe(true);
    expect(vm.selectedBed!.placement.position.x).toBe(0);
    vm.pointerUp(2);
    vm.pointerUp(1);
    expect(vm.isGesturing).toBe(false);
  });

  it("a click without movement does not save", async () => {
    const vm = await makeVm();
    vm.beginMove(1, 1, "mouse", 0, { x: 10, y: 10 });
    vm.pointerDown(1, "mouse", 0, { x: 10, y: 10 });
    vm.pointerUp(1);
    await flush();
    expect(update).not.toHaveBeenCalled();
    expect(vm.bedSaveStatus).toBe("idle");
  });

  it("returns the bed to its last saved position when the save fails", async () => {
    update.mockRejectedValue(new Error("boom"));
    const vm = await makeVm();
    vm.beginMove(1, 1, "mouse", 0, { x: 0, y: 0 });
    vm.pointerDown(1, "mouse", 0, { x: 0, y: 0 });
    vm.pointerMove(1, { x: 200, y: 0 });
    vm.pointerUp(1);
    await flush();
    expect(vm.bedSaveStatus).toBe("error");
    expect(vm.bedSaveError).toBeTruthy();
    expect(vm.selectedBed!.placement.position).toEqual({ x: 0, y: 0 });
    expect(vm.changes).toHaveLength(0);
  });

  it("Esc during a drag restores the bed without saving", async () => {
    const vm = await makeVm();
    vm.beginMove(1, 1, "mouse", 0, { x: 0, y: 0 });
    vm.pointerDown(1, "mouse", 0, { x: 0, y: 0 });
    vm.pointerMove(1, { x: 200, y: 0 });
    vm.escape();
    expect(vm.selectedBed!.placement.position).toEqual({ x: 0, y: 0 });
    vm.pointerUp(1);
    await flush();
    expect(update).not.toHaveBeenCalled();
  });

  it("does not start a move while panning", async () => {
    const vm = await makeVm();
    vm.setSpaceDown(true);
    vm.beginMove(1, 1, "mouse", 0, { x: 0, y: 0 });
    expect(vm.isBedInteracting).toBe(false);
  });

  it("rotates in 15 degree steps, and freely with Shift", async () => {
    const vm = await makeVm();
    vm.selectBed(1);
    vm.beginRotate(1, 0);
    vm.pointerDown(1, "mouse", 0, { x: 0, y: -100 });
    // pointer straight right of the centre -> 90 degrees
    vm.pointerMove(1, { x: 100, y: 0 });
    expect(vm.selectedBed!.placement.rotationDeg).toBeCloseTo(90, 9);
    // 100 px right, 20 px up -> 90 - 11.3 = 78.7 -> snaps to 75
    vm.pointerMove(1, { x: 100, y: -20 });
    expect(vm.selectedBed!.placement.rotationDeg).toBeCloseTo(75, 9);
    vm.pointerMove(1, { x: 100, y: -20 }, true);
    expect(vm.selectedBed!.placement.rotationDeg).toBeCloseTo(78.69, 1);
    vm.pointerUp(1);
    await flush();
    expect(update).toHaveBeenCalledWith(5, 1, expect.objectContaining({ rotationDeg: expect.closeTo(78.69, 1) }));
  });

  it("arrow keys nudge the selected bed by one snap step and save", async () => {
    const vm = await makeVm();
    expect(vm.nudge(1, 0)).toBe(false); // nothing selected
    vm.selectBed(1);
    expect(vm.nudge(1, 0)).toBe(true);
    expect(vm.nudge(0, -1)).toBe(true);
    expect(vm.selectedBed!.placement.position.x).toBeCloseTo(0.1, 9);
    expect(vm.selectedBed!.placement.position.y).toBeCloseTo(-0.1, 9);
    await flush();
    await flush();
    expect(update).toHaveBeenLastCalledWith(5, 1, expect.objectContaining({ positionX: expect.closeTo(0.1, 9), positionY: expect.closeTo(-0.1, 9) }));
    expect(vm.bedSaveStatus).toBe("saved");
  });

  it("flags overlapping beds without blocking the move", async () => {
    const vm = await makeVm([bed(1, 0, 0), bed(2, 5, 0)]);
    expect(vm.overlappingBedIds.size).toBe(0);
    vm.beginMove(2, 1, "mouse", 0, { x: 500, y: 0 });
    vm.pointerDown(1, "mouse", 0, { x: 500, y: 0 });
    vm.pointerMove(1, { x: 100, y: 0 });
    expect(vm.overlappingBedIds).toEqual(new Set([1, 2]));
    expect(vm.selectedOverlaps.map((b) => b.id)).toEqual([1]);
    vm.pointerUp(1);
    await flush();
    expect(update).toHaveBeenCalled();
  });

  it.each(["rectangle", "circle"] as const)("moves a bed with the %s tool active, without starting a drawing", async (tool) => {
    const vm = await makeVm();
    vm.setTool(tool);
    vm.beginMove(1, 1, "mouse", 0, { x: 10, y: 10 });
    expect(vm.pointerDown(1, "mouse", 0, { x: 10, y: 10 })).toBe(true);
    expect(vm.tool).toBe(tool);
    expect(vm.selectedBedId).toBe(1);
    vm.pointerMove(1, { x: 163, y: 54 });
    expect(vm.liveDraft).toBeNull();
    expect(vm.selectedBed!.placement.position.x).toBeCloseTo(1.5, 9);
    expect(vm.selectedBed!.placement.position.y).toBeCloseTo(0.4, 9);
    vm.pointerUp(1);
    expect(vm.tool).toBe(tool);
    expect(vm.pending).toBeNull();
    await flush();
    expect(update).toHaveBeenCalledTimes(1);
    expect(vm.changes).toHaveLength(1);
  });

  it("rotates the selected bed from its handle with a draw tool active", async () => {
    const vm = await makeVm();
    vm.selectBed(1);
    vm.setTool("circle");
    vm.beginRotate(1, 0);
    expect(vm.pointerDown(1, "mouse", 0, { x: 0, y: -100 })).toBe(true);
    vm.pointerMove(1, { x: 100, y: 0 });
    expect(vm.selectedBed!.placement.rotationDeg).toBe(90);
    vm.pointerUp(1);
    expect(vm.tool).toBe("circle");
    await flush();
    expect(vm.changes).toHaveLength(1);
  });

  it("a press on empty canvas with a draw tool still starts a drawing, and pan keys beat a bed", async () => {
    const vm = await makeVm();
    vm.setTool("rectangle");
    expect(vm.pointerDown(1, "mouse", 0, { x: 900, y: 900 })).toBe(true);
    expect(vm.drawing).not.toBeNull();
    vm.pointerUp(1, true);
    vm.setSpaceDown(true);
    vm.beginMove(1, 2, "mouse", 0, { x: 10, y: 10 });
    expect(vm.isBedInteracting).toBe(false);
    vm.beginMove(1, 3, "mouse", 1, { x: 10, y: 10 });
    expect(vm.isBedInteracting).toBe(false);
  });

  it.each(["rectangle", "circle", "polygon"] as const)("a press on empty canvas with the %s tool deselects the bed", async (tool) => {
    const vm = await makeVm();
    vm.selectBed(1);
    vm.setTool(tool);
    vm.pointerDown(1, "mouse", 0, { x: 900, y: 900 });
    expect(vm.selectedBedId).toBeNull();
    vm.pointerUp(1, true);
  });

  it("a finger tap on empty canvas with a draw tool deselects the bed, and a press on a bed keeps it selected", async () => {
    const vm = await makeVm();
    vm.selectBed(1);
    vm.setTool("rectangle");
    vm.pointerDown(1, "touch", 0, { x: 900, y: 900 });
    expect(vm.selectedBedId).toBeNull();
    vm.pointerUp(1, true);
    vm.beginMove(1, 2, "mouse", 0, { x: 10, y: 10 });
    expect(vm.pointerDown(2, "mouse", 0, { x: 10, y: 10 })).toBe(true);
    expect(vm.selectedBedId).toBe(1);
    expect(vm.drawing).toBeNull();
  });
});
