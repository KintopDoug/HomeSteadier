import { beforeEach, describe, expect, it, vi } from "vitest";
import { GardenApi } from "../api/GardenApi";
import { session } from "../stores/SessionStore";
import { GardenViewModel } from "./GardenViewModel";

vi.mock("../api/GardenApi", () => ({
  GardenApi: { updateBedAsync: vi.fn(), deleteBedAsync: vi.fn(), getForFarmAsync: vi.fn(), getBedsAsync: vi.fn() },
}));

const update = vi.mocked(GardenApi.updateBedAsync);
const remove = vi.mocked(GardenApi.deleteBedAsync);

const rectBed = { id: 1, name: "Bed 1", shapeType: "rectangle", geometry: { width: 2, length: 1 }, sunlightHours: 6, positionX: 0, positionY: 0, rotationDeg: 0 };
const polyBed = {
  id: 2,
  name: "Poly",
  shapeType: "polygon",
  geometry: { vertices: [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 2 }, { x: 0, y: 2 }] },
  sunlightHours: 6,
  positionX: 10,
  positionY: 10,
  rotationDeg: 0,
};

const makeVm = async () => {
  vi.mocked(GardenApi.getForFarmAsync).mockResolvedValue({ id: 5 });
  vi.mocked(GardenApi.getBedsAsync).mockResolvedValue([rectBed, polyBed]);
  const vm = new GardenViewModel(1);
  await vm.initialize();
  vm.viewport = { scale: 100, offsetX: 0, offsetY: 0 };
  return vm;
};
const flush = () => new Promise((r) => setTimeout(r, 0));

describe("editing beds", () => {
  beforeEach(() => {
    update.mockReset().mockResolvedValue({});
    remove.mockReset().mockResolvedValue(undefined);
    session.signIn({ token: "t", user: { id: 1, unitSystem: "metric" } });
  });

  it("saves detail edits and records them for undo", async () => {
    const vm = await makeVm();
    vm.selectBed(1);
    expect(vm.setBedName("  ")).toBe("Name is required.");
    expect(vm.setBedSunlight(30)).toMatch(/between 0 and 24/);
    expect(vm.setBedName("Herbs")).toBeNull();
    await flush();
    expect(update).toHaveBeenCalledWith(5, 1, expect.objectContaining({ name: "Herbs" }));
    expect(vm.changes[0].beforeDetails.name).toBe("Bed 1");
    expect(vm.changes[0].afterDetails.name).toBe("Herbs");
  });

  it("saves exact dimensions, position and rotation", async () => {
    const vm = await makeVm();
    vm.selectBed(1);
    expect(vm.setRectangleSize(0, 1)).toMatch(/greater than 0/);
    vm.setRectangleSize(3, 1.5);
    vm.setBedPosition(4, 5);
    vm.setBedRotation(-90);
    await flush();
    const last = update.mock.calls.at(-1)![2];
    expect(last).toMatchObject({ geometry: { width: 3, length: 1.5 }, positionX: 4, positionY: 5, rotationDeg: 270 });
  });

  it("returns the details to the saved state when the save fails", async () => {
    update.mockRejectedValue(new Error("boom"));
    const vm = await makeVm();
    vm.selectBed(1);
    vm.setBedName("Herbs");
    await flush();
    expect(vm.selectedBed!.name).toBe("Bed 1");
    expect(vm.bedSaveStatus).toBe("error");
  });

  it("drags a rectangle handle and saves once on release", async () => {
    const vm = await makeVm();
    vm.selectBed(1);
    vm.beginHandle({ kind: "rect", sx: 1, sy: 0 }, 1, 0);
    vm.pointerDown(1, "mouse", 0, { x: 100, y: 0 });
    vm.pointerMove(1, { x: 200, y: 0 });
    expect(update).not.toHaveBeenCalled();
    vm.pointerUp(1);
    await flush();
    expect(update).toHaveBeenCalledTimes(1);
    expect(vm.selectedBed!.placement.shape).toEqual({ kind: "rectangle", width: 3, length: 1 });
    expect(vm.changes).toHaveLength(1);
  });

  it("refuses a polygon corner drag that would cross edges", async () => {
    const vm = await makeVm();
    vm.selectBed(2);
    vm.beginHandle({ kind: "vertex", index: 2 }, 1, 0);
    vm.pointerDown(1, "mouse", 0, { x: 1200, y: 1200 });
    vm.pointerMove(1, { x: 900, y: 1100 }); // would cross the opposite corner
    expect(vm.editRefusal).toBeTruthy();
    vm.pointerUp(1);
    await flush();
    expect(update).not.toHaveBeenCalled();
  });

  it("adds a corner on double-click and removes one with Delete, keeping three", async () => {
    const vm = await makeVm();
    vm.selectBed(2);
    expect(vm.addVertexAt({ x: 1100, y: 1000 })).toBe(true);
    expect(vm.selectedVertex).toBe(1);
    await flush();
    expect(update.mock.calls.at(-1)![2].geometry?.vertices).toHaveLength(5);
    const key = { key: "Delete", code: "Delete", altKey: false, ctrlKey: false, metaKey: false, editing: false, typing: false };
    expect(vm.handleKey(key)).toBe(true);
    expect(vm.selectedBed!.placement.shape).toMatchObject({ vertices: expect.arrayContaining([]) });
    await flush();
    expect(update.mock.calls.at(-1)![2].geometry?.vertices).toHaveLength(4);
    vm.removeVertex(0);
    await flush();
    expect(vm.removeVertex(0)).toBe(false);
    expect(vm.editRefusal).toMatch(/at least 3/);
  });

  it("asks before deleting, then removes the bed and records it", async () => {
    const vm = await makeVm();
    vm.selectBed(1);
    vm.requestDelete();
    expect(vm.confirmingDelete).toBe(true);
    expect(remove).not.toHaveBeenCalled();
    vm.cancelDelete();
    expect(vm.confirmingDelete).toBe(false);
    vm.requestDelete();
    await vm.confirmDelete();
    expect(remove).toHaveBeenCalledWith(5, 1);
    expect(vm.beds.map((b) => b.id)).toEqual([2]);
    expect(vm.selectedBedId).toBeNull();
    expect(vm.deletions[0].bed.name).toBe("Bed 1");
  });

  it("keeps the bed when the delete fails", async () => {
    remove.mockRejectedValue(new Error("boom"));
    const vm = await makeVm();
    vm.selectBed(1);
    vm.requestDelete();
    await vm.confirmDelete();
    expect(vm.beds).toHaveLength(2);
    expect(vm.deleteError).toBeTruthy();
  });
});
