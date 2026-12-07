import { beforeEach, describe, expect, it, vi } from "vitest";
import { GardenApi } from "../api/GardenApi";
import { session } from "../stores/SessionStore";
import { GardenViewModel, type KeyInput } from "./GardenViewModel";

vi.mock("../api/GardenApi", () => ({
  GardenApi: { updateBedAsync: vi.fn(), deleteBedAsync: vi.fn(), createBedAsync: vi.fn(), getForFarmAsync: vi.fn(), getBedsAsync: vi.fn() },
}));

const update = vi.mocked(GardenApi.updateBedAsync);
const remove = vi.mocked(GardenApi.deleteBedAsync);
const create = vi.mocked(GardenApi.createBedAsync);

const rectBed = { id: 1, name: "Bed 1", shapeType: "rectangle", geometry: { width: 2, length: 1 }, sunlightHours: 6, positionX: 0, positionY: 0, rotationDeg: 0 };

const makeVm = async () => {
  vi.mocked(GardenApi.getForFarmAsync).mockResolvedValue({ id: 5 });
  vi.mocked(GardenApi.getBedsAsync).mockResolvedValue([rectBed]);
  const vm = new GardenViewModel(1);
  await vm.initialize();
  vm.viewport = { scale: 100, offsetX: 0, offsetY: 0 };
  return vm;
};
const flush = () => new Promise((r) => setTimeout(r, 0));
const key = (o: Partial<KeyInput>): KeyInput => ({ key: "", code: "", altKey: false, ctrlKey: false, metaKey: false, editing: false, typing: false, ...o });

describe("undo / redo", () => {
  beforeEach(() => {
    update.mockReset().mockResolvedValue({});
    remove.mockReset().mockResolvedValue(undefined);
    create.mockReset();
    session.signIn({ token: "t", user: { id: 1, unitSystem: "metric" } });
  });

  it("undoes and redoes a detail edit, saving each to the API", async () => {
    const vm = await makeVm();
    vm.selectBed(1);
    vm.setBedName("Herbs");
    await flush();
    expect(vm.canUndo).toBe(true);
    await vm.undo();
    expect(vm.beds[0].name).toBe("Bed 1");
    expect(update).toHaveBeenLastCalledWith(5, 1, expect.objectContaining({ name: "Bed 1" }));
    expect(vm.canRedo).toBe(true);
    await vm.redo();
    expect(vm.beds[0].name).toBe("Herbs");
    expect(update).toHaveBeenLastCalledWith(5, 1, expect.objectContaining({ name: "Herbs" }));
  });

  it("counts one drag as one step", async () => {
    const vm = await makeVm();
    vm.beginMove(1, 1, "mouse", 0, { x: 100, y: 50 });
    vm.pointerDown(1, "mouse", 0, { x: 100, y: 50 });
    for (const x of [120, 150, 200, 300]) vm.pointerMove(1, { x, y: 50 });
    vm.pointerUp(1);
    await flush();
    expect(vm.history.undo).toHaveLength(1);
    await vm.undo();
    expect(vm.beds[0].placement.position.x).toBe(0);
    expect(vm.canUndo).toBe(false);
  });

  it("clears redo on a new action", async () => {
    const vm = await makeVm();
    vm.selectBed(1);
    vm.setBedName("A");
    await flush();
    await vm.undo();
    expect(vm.canRedo).toBe(true);
    vm.setBedName("B");
    await flush();
    expect(vm.canRedo).toBe(false);
  });

  it("undoes a create by deleting the bed, and redoes it by re-creating it", async () => {
    const vm = await makeVm();
    vm.pending = { shape: { kind: "rectangle", width: 1, length: 1 }, position: { x: 3, y: 3 } };
    create.mockResolvedValueOnce({ ...rectBed, id: 2, name: "New", positionX: 3, positionY: 3 });
    await vm.saveBed("New", 6, 1, 1);
    await vm.undo();
    expect(remove).toHaveBeenCalledWith(5, 2);
    expect(vm.beds.map((b) => b.id)).toEqual([1]);
    create.mockResolvedValueOnce({ ...rectBed, id: 9, name: "New", positionX: 3, positionY: 3 });
    await vm.redo();
    expect(vm.beds.map((b) => b.id)).toEqual([1, 9]);
    await vm.undo();
    expect(remove).toHaveBeenLastCalledWith(5, 9);
  });

  it("undoes a delete by re-creating the bed and remaps older history to the new id", async () => {
    const vm = await makeVm();
    vm.selectBed(1);
    vm.setBedName("Herbs");
    await flush();
    await vm.confirmDelete();
    expect(vm.beds).toHaveLength(0);
    create.mockResolvedValueOnce({ ...rectBed, id: 7, name: "Herbs" });
    await vm.undo();
    expect(create).toHaveBeenCalledWith(5, expect.objectContaining({ name: "Herbs", shapeType: "rectangle", geometry: { width: 2, length: 1 } }));
    expect(vm.beds.map((b) => b.id)).toEqual([7]);
    expect(vm.history.undo[0].bedId).toBe(7);
    await vm.undo();
    expect(update).toHaveBeenLastCalledWith(5, 7, expect.objectContaining({ name: "Bed 1" }));
    expect(vm.beds[0].name).toBe("Bed 1");
  });

  it("skips a step that cannot be applied, with a message, and stays consistent", async () => {
    const vm = await makeVm();
    vm.selectBed(1);
    vm.setBedName("Herbs");
    await flush();
    update.mockRejectedValueOnce(new Error("404"));
    expect(await vm.undo()).toBe(false);
    expect(vm.historyMessage).toMatch(/skipped/);
    expect(vm.canUndo).toBe(false);
    expect(vm.canRedo).toBe(false);
    expect(vm.beds[0].name).toBe("Herbs");
  });

  it("handles the keyboard shortcuts and ignores them in text fields", async () => {
    const vm = await makeVm();
    vm.selectBed(1);
    vm.setBedName("Herbs");
    await flush();
    expect(vm.handleKey(key({ key: "z", ctrlKey: true, editing: true }))).toBe(false);
    expect(vm.beds[0].name).toBe("Herbs");
    expect(vm.handleKey(key({ key: "z", metaKey: true }))).toBe(true);
    await flush();
    expect(vm.beds[0].name).toBe("Bed 1");
    expect(vm.handleKey(key({ key: "Z", ctrlKey: true, shiftKey: true }))).toBe(true);
    await flush();
    expect(vm.beds[0].name).toBe("Herbs");
    vm.handleKey(key({ key: "z", ctrlKey: true }));
    await flush();
    vm.handleKey(key({ key: "y", ctrlKey: true }));
    await flush();
    expect(vm.beds[0].name).toBe("Herbs");
  });
});
