import { beforeEach, describe, expect, it, vi } from "vitest";
import { GardenApi } from "../api/GardenApi";
import { session } from "../stores/SessionStore";
import { GardenViewModel, type KeyInput } from "./GardenViewModel";

vi.mock("../api/GardenApi", () => ({
  GardenApi: {
    updateBedAsync: vi.fn(),
    deleteBedAsync: vi.fn(),
    createBedAsync: vi.fn(),
    getForFarmAsync: vi.fn(),
    getBedsAsync: vi.fn(),
    createPlantingAsync: vi.fn(),
  },
}));

const createBed = vi.mocked(GardenApi.createBedAsync);
const createPlanting = vi.mocked(GardenApi.createPlantingAsync);
const deleteBed = vi.mocked(GardenApi.deleteBedAsync);

const original = {
  id: 1,
  name: "Herbs",
  shapeType: "rectangle",
  geometry: { width: 2, length: 1 },
  sunlightHours: 5,
  positionX: 3,
  positionY: 2,
  rotationDeg: 30,
  plantings: [
    { id: 10, gardenBedId: 1, cropTypeId: 7, cropName: "Tomato", spacingInches: 24, shapeType: "rectangle", geometry: { x: 0.2, y: 0.1, width: 0.8, length: 0.3 } },
    { id: 11, gardenBedId: 1, cropTypeId: 8, cropName: "Basil", spacingInches: 12, shapeType: "rectangle", geometry: { x: -0.5, y: -0.2, width: 0.4, length: 0.2 } },
  ],
};

let nextBed = 50;
let firstId = 0;
let nextPlanting = 500;

const makeVm = async (bed: object = original) => {
  vi.mocked(GardenApi.getForFarmAsync).mockResolvedValue({ id: 5 });
  vi.mocked(GardenApi.getBedsAsync).mockResolvedValue([bed]);
  const vm = new GardenViewModel(1);
  await vm.initialize();
  vm.viewport = { scale: 100, offsetX: 0, offsetY: 0 };
  return vm;
};
const flush = () => new Promise((r) => setTimeout(r, 0));
const key = (o: Partial<KeyInput>): KeyInput => ({ key: "", code: "", altKey: false, ctrlKey: false, metaKey: false, editing: false, typing: false, ...o });

describe("copy and paste a bed", () => {
  beforeEach(() => {
    session.signIn({ token: "t", user: { id: 1, unitSystem: "metric" } });
    firstId = nextBed = nextBed + 10;
    createBed.mockReset().mockImplementation(async (_g, req) => ({ ...req, id: nextBed++, plantings: [] }));
    createPlanting.mockReset().mockImplementation(async (_g, bedId, req) => ({
      id: nextPlanting++,
      gardenBedId: bedId,
      cropTypeId: req.cropTypeId,
      cropName: "x",
      spacingInches: 12,
      shapeType: req.shapeType,
      geometry: req.geometry,
    }));
    deleteBed.mockReset().mockResolvedValue(undefined);
  });

  it("pastes a copy offset one grid step, named, with the same shape, rotation, sunlight and plantings, and selects it", async () => {
    const vm = await makeVm();
    vm.selectBed(1);
    expect(vm.handleKey(key({ key: "c", ctrlKey: true }))).toBe(true);
    expect(createBed).not.toHaveBeenCalled();
    expect(vm.handleKey(key({ key: "v", ctrlKey: true }))).toBe(true);
    await flush();
    expect(createBed).toHaveBeenCalledTimes(1);
    expect(createBed.mock.calls[0][1]).toMatchObject({
      name: "Herbs (copy)",
      shapeType: "rectangle",
      geometry: { width: 2, length: 1 },
      sunlightHours: 5,
      positionX: 4,
      positionY: 3,
      rotationDeg: 30,
    });
    expect(createPlanting).toHaveBeenCalledTimes(2);
    expect(createPlanting.mock.calls.map((c) => [c[1], c[2].cropTypeId, c[2].geometry])).toEqual([
      [firstId, 7, { x: 0.2, y: 0.1, width: 0.8, length: 0.3 }],
      [firstId, 8, { x: -0.5, y: -0.2, width: 0.4, length: 0.2 }],
    ]);
    expect(vm.beds).toHaveLength(2);
    expect(vm.selectedBedId).toBe(firstId);
    expect(vm.beds[1].plantings).toHaveLength(2);
    expect(vm.isPasting).toBe(false);
  });

  it("works with the Cmd key", async () => {
    const vm = await makeVm();
    vm.selectBed(1);
    expect(vm.handleKey(key({ key: "c", metaKey: true }))).toBe(true);
    expect(vm.handleKey(key({ key: "v", metaKey: true }))).toBe(true);
    await flush();
    expect(vm.beds).toHaveLength(2);
  });

  it("steps one more offset for each further paste, and keeps the snapshot after the original changes", async () => {
    const vm = await makeVm();
    vm.selectBed(1);
    vm.copyBed();
    await vm.pasteBed();
    vm.selectBed(1);
    vm.setBedName("Renamed");
    await flush();
    await vm.pasteBed();
    expect(createBed.mock.calls[1][1]).toMatchObject({ name: "Herbs (copy)", positionX: 5, positionY: 4 });
  });

  it("copies circle and polygon beds", async () => {
    const circle = { ...original, shapeType: "circle", geometry: { radius: 1.5 }, plantings: [] };
    const vm = await makeVm(circle);
    vm.selectBed(1);
    vm.copyBed();
    await vm.pasteBed();
    expect(createBed.mock.calls[0][1]).toMatchObject({ shapeType: "circle", geometry: { radius: 1.5 } });
    const polygon = { ...original, shapeType: "polygon", geometry: { vertices: [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 1, y: 2 }] }, plantings: [] };
    const vm2 = await makeVm(polygon);
    vm2.selectBed(1);
    vm2.copyBed();
    await vm2.pasteBed();
    expect(createBed.mock.calls[1][1]).toMatchObject({ shapeType: "polygon", geometry: { vertices: [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 1, y: 2 }] } });
  });

  it("trims a long name to the limit", async () => {
    const vm = await makeVm({ ...original, name: "x".repeat(255) });
    vm.selectBed(1);
    vm.copyBed();
    await vm.pasteBed();
    const name = createBed.mock.calls[0][1].name;
    expect(name).toHaveLength(255);
    expect(name.endsWith(" (copy)")).toBe(true);
  });

  it("does nothing with no bed selected, or with nothing copied, and does not swallow the key", async () => {
    const vm = await makeVm();
    expect(vm.handleKey(key({ key: "c", ctrlKey: true }))).toBe(false);
    expect(vm.clipboard).toBeNull();
    vm.selectBed(1);
    expect(vm.handleKey(key({ key: "v", ctrlKey: true }))).toBe(false);
    await flush();
    expect(createBed).not.toHaveBeenCalled();
  });

  it("ignores the keys while a text field has focus", async () => {
    const vm = await makeVm();
    vm.selectBed(1);
    expect(vm.handleKey(key({ key: "c", ctrlKey: true, editing: true }))).toBe(false);
    expect(vm.clipboard).toBeNull();
    vm.copyBed();
    expect(vm.handleKey(key({ key: "v", ctrlKey: true, editing: true }))).toBe(false);
    await flush();
    expect(createBed).not.toHaveBeenCalled();
  });

  it("blocks a second paste until the first save finishes", async () => {
    const vm = await makeVm();
    vm.selectBed(1);
    vm.copyBed();
    const first = vm.pasteBed();
    expect(vm.isPasting).toBe(true);
    expect(await vm.pasteBed()).toBe(false);
    await first;
    expect(createBed).toHaveBeenCalledTimes(1);
  });

  it("refuses a copy that would land out of range", async () => {
    const vm = await makeVm({ ...original, positionX: 100 });
    vm.selectBed(1);
    vm.copyBed();
    expect(await vm.pasteBed()).toBe(false);
    expect(vm.pasteMessage).toMatch(/not pasted/);
    expect(createBed).not.toHaveBeenCalled();
  });

  it("reports a failed bed save and keeps the clipboard", async () => {
    const vm = await makeVm();
    vm.selectBed(1);
    vm.copyBed();
    createBed.mockRejectedValueOnce(new Error("boom"));
    expect(await vm.pasteBed()).toBe(false);
    expect(vm.pasteMessage).toBeTruthy();
    expect(vm.beds).toHaveLength(1);
    expect(vm.clipboard).not.toBeNull();
    expect(vm.canUndo).toBe(false);
  });

  it("keeps the bed and says so when a planting fails to save", async () => {
    const vm = await makeVm();
    vm.selectBed(1);
    vm.copyBed();
    createPlanting.mockRejectedValueOnce(new Error("boom"));
    expect(await vm.pasteBed()).toBe(true);
    expect(vm.beds).toHaveLength(2);
    expect(vm.beds[1].plantings).toHaveLength(1);
    expect(vm.pasteMessage).toMatch(/1 of 2 planting areas/);
  });

  it("undoes a paste in one step (bed and plantings), and redo brings both back", async () => {
    const vm = await makeVm();
    vm.selectBed(1);
    vm.copyBed();
    await vm.pasteBed();
    expect(vm.history.undo).toHaveLength(1);
    await vm.undo();
    expect(deleteBed).toHaveBeenCalledWith(5, firstId);
    expect(vm.beds).toHaveLength(1);
    expect(vm.canUndo).toBe(false);
    createPlanting.mockClear();
    await vm.redo();
    expect(createBed).toHaveBeenCalledTimes(2);
    expect(createPlanting).toHaveBeenCalledTimes(2);
    expect(vm.beds).toHaveLength(2);
    expect(vm.beds[1].id).toBe(firstId + 1);
    expect(vm.beds[1].plantings).toHaveLength(2);
    expect(vm.history.undo.at(-1)?.bedId).toBe(firstId + 1);
    await vm.undo();
    expect(deleteBed).toHaveBeenLastCalledWith(5, firstId + 1);
  });
});
