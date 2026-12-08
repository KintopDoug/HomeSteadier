import { beforeEach, describe, expect, it, vi } from "vitest";
import { GardenApi } from "../api/GardenApi";
import { session } from "../stores/SessionStore";
import { GardenViewModel, type KeyInput } from "./GardenViewModel";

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

const makeVm = async () => {
  vi.mocked(GardenApi.getForFarmAsync).mockResolvedValue({ id: 5 });
  vi.mocked(GardenApi.getBedsAsync).mockResolvedValue([bed(1, 0, 0)]);
  const vm = new GardenViewModel(1);
  await vm.initialize();
  vm.viewport = { scale: 100, offsetX: 0, offsetY: 0 };
  vm.selectedBedId = 1;
  return vm;
};

const key = (overrides: Partial<KeyInput>): KeyInput => ({
  key: "",
  code: "",
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  editing: false,
  typing: false,
  ...overrides,
});

const flush = () => new Promise((r) => setTimeout(r, 0));

describe("keyboard policy", () => {
  beforeEach(() => {
    update.mockReset();
    update.mockResolvedValue({});
    session.signIn({ token: "t", user: { id: 1, unitSystem: "metric" } });
  });

  it("an arrow key nudges the selected bed one snap step and saves it", async () => {
    const vm = await makeVm();
    expect(vm.handleKey(key({ key: "ArrowRight", code: "ArrowRight" }))).toBe(true);
    expect(vm.selectedBed!.placement.position.x).toBeCloseTo(0.1, 9);
    await flush();
    expect(update).toHaveBeenCalledWith(5, 1, expect.objectContaining({ positionX: expect.closeTo(0.1, 9) }));
  });

  it("ignores arrows with Alt, Ctrl or Meta held, and while editing a field", async () => {
    const vm = await makeVm();
    expect(vm.handleKey(key({ key: "ArrowRight", code: "ArrowRight", altKey: true }))).toBe(false);
    expect(vm.handleKey(key({ key: "ArrowRight", code: "ArrowRight", ctrlKey: true }))).toBe(false);
    expect(vm.handleKey(key({ key: "ArrowRight", code: "ArrowRight", metaKey: true }))).toBe(false);
    expect(vm.handleKey(key({ key: "ArrowRight", code: "ArrowRight", editing: true }))).toBe(false);
    expect(vm.selectedBed!.placement.position.x).toBe(0);
    await flush();
    expect(update).not.toHaveBeenCalled();
  });

  it("Space starts a pan unless the focus is in a field or button", async () => {
    const vm = await makeVm();
    expect(vm.handleKey(key({ key: " ", code: "Space", typing: true }))).toBe(false);
    expect(vm.isSpaceDown).toBe(false);
    expect(vm.handleKey(key({ key: " ", code: "Space" }))).toBe(true);
    expect(vm.isSpaceDown).toBe(true);
    vm.handleKeyUp("Space");
    expect(vm.isSpaceDown).toBe(false);
  });

  it("an unrelated key is not used", async () => {
    const vm = await makeVm();
    expect(vm.handleKey(key({ key: "a", code: "KeyA" }))).toBe(false);
    expect(vm.selectedBed!.placement.position).toEqual({ x: 0, y: 0 });
    expect(vm.isSpaceDown).toBe(false);
  });

  it("Escape cancels a move in progress, and is not reported as used", async () => {
    const vm = await makeVm();
    vm.beginMove(1, 1, "mouse", 0, { x: 0, y: 0 });
    vm.pointerDown(1, "mouse", 0, { x: 0, y: 0 });
    vm.pointerMove(1, { x: 200, y: 0 });
    expect(vm.handleKey(key({ key: "Escape", code: "Escape" }))).toBe(false);
    expect(vm.selectedBed!.placement.position).toEqual({ x: 0, y: 0 });
    await flush();
    expect(update).not.toHaveBeenCalled();
  });

  describe("Delete key", () => {
    const del = (o: Partial<KeyInput> = {}) => key({ key: "Delete", code: "Delete", ...o });

    it("opens the delete confirmation for the selected bed without deleting it", async () => {
      const vm = await makeVm();
      expect(vm.handleKey(del())).toBe(true);
      expect(vm.confirmingDelete).toBe(true);
      expect(vm.beds).toHaveLength(1);
    });

    it("does nothing with no bed selected", async () => {
      const vm = await makeVm();
      vm.selectedBedId = null;
      expect(vm.handleKey(del())).toBe(false);
      expect(vm.confirmingDelete).toBe(false);
    });

    it("does nothing in a field or with Ctrl, Cmd or Alt held", async () => {
      const vm = await makeVm();
      for (const o of [{ editing: true }, { typing: true }, { ctrlKey: true }, { metaKey: true }, { altKey: true }]) {
        expect(vm.handleKey(del(o))).toBe(false);
      }
      expect(vm.confirmingDelete).toBe(false);
    });

    it("does nothing while a bed is being moved", async () => {
      const vm = await makeVm();
      vm.beginMove(1, 1, "mouse", 0, { x: 0, y: 0 });
      vm.pointerDown(1, "mouse", 0, { x: 0, y: 0 });
      expect(vm.handleKey(del())).toBe(false);
      expect(vm.confirmingDelete).toBe(false);
    });

    it("does nothing while a new bed is waiting in the draft panel", async () => {
      const vm = await makeVm();
      vm.pending = { shape: { kind: "rectangle", width: 100, length: 100 }, position: { x: 0, y: 0 }, rotationDeg: 0 } as never;
      expect(vm.handleKey(del())).toBe(false);
      expect(vm.confirmingDelete).toBe(false);
    });

    it("does nothing when the confirmation is already open", async () => {
      const vm = await makeVm();
      vm.requestDelete();
      expect(vm.handleKey(del())).toBe(false);
      expect(vm.confirmingDelete).toBe(true);
    });

    it("a selected polygon corner takes priority over the bed", async () => {
      const vm = await makeVm();
      vm.selectedVertex = 0;
      expect(vm.handleKey(del())).toBe(true);
      expect(vm.confirmingDelete).toBe(false);
    });
  });
});
