import { beforeEach, describe, expect, it, vi } from "vitest";
import { GardenApi } from "../api/GardenApi";
import { localToWorld, type Point } from "../garden/gardenGeometry";
import type { CropOption } from "../garden/planting";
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
    updatePlantingAsync: vi.fn(),
    deletePlantingAsync: vi.fn(),
  },
}));

const createPlanting = vi.mocked(GardenApi.createPlantingAsync);
const updatePlanting = vi.mocked(GardenApi.updatePlantingAsync);
const deletePlanting = vi.mocked(GardenApi.deletePlantingAsync);

const tomato: CropOption = { id: 7, name: "Tomato", spacingInches: 24 };
const basil: CropOption = { id: 8, name: "Basil", spacingInches: 12 };

/** A 2 m x 1 m bed centred at (3, 2) and turned 90 degrees, so bed-local and world axes differ. */
const bedResponse = (rotationDeg = 90) => ({
  id: 1,
  name: "Bed 1",
  shapeType: "rectangle",
  geometry: { width: 2, length: 1 },
  sunlightHours: 6,
  positionX: 3,
  positionY: 2,
  rotationDeg,
  plantings: [],
});

const makeVm = async (rotationDeg = 90) => {
  vi.mocked(GardenApi.getForFarmAsync).mockResolvedValue({ id: 5 });
  vi.mocked(GardenApi.getBedsAsync).mockResolvedValue([bedResponse(rotationDeg)]);
  const vm = new GardenViewModel(1);
  await vm.initialize();
  vm.viewport = { scale: 100, offsetX: 0, offsetY: 0 };
  vm.selectBed(1);
  vm.setPlantingCrop(tomato);
  return vm;
};

const flush = () => new Promise((r) => setTimeout(r, 0));
const key = (o: Partial<KeyInput>): KeyInput => ({ key: "", code: "", altKey: false, ctrlKey: false, metaKey: false, editing: false, typing: false, ...o });

/** Screen position (scale 100, no offset) of a bed-local point on the bed, whatever its rotation. */
const screen = (vm: GardenViewModel, local: Point): Point => {
  const w = localToWorld(local, vm.beds[0].placement);
  return { x: w.x * 100, y: w.y * 100 };
};

const drag = (vm: GardenViewModel, a: Point, b: Point) => {
  const from = screen(vm, a);
  const to = screen(vm, b);
  vm.pointerDown(1, "mouse", 0, from);
  vm.pointerMove(1, to);
  vm.pointerUp(1);
};

const click = (vm: GardenViewModel, local: Point) => {
  const at = screen(vm, local);
  vm.pointerDown(1, "mouse", 0, at);
  vm.pointerUp(1);
};

let nextId = 100;
const planted = (req: Parameters<typeof GardenApi.createPlantingAsync>[2]) => ({
  id: nextId++,
  gardenBedId: 1,
  cropTypeId: req.cropTypeId,
  cropName: req.cropTypeId === 7 ? "Tomato" : "Basil",
  spacingInches: req.cropTypeId === 7 ? 24 : 12,
  shapeType: req.shapeType,
  geometry: req.geometry,
});

describe("planting areas", () => {
  beforeEach(() => {
    session.signIn({ token: "t", user: { id: 1, unitSystem: "metric" } });
    createPlanting.mockReset().mockImplementation(async (_g, _b, req) => planted(req));
    updatePlanting.mockReset().mockImplementation(async (_g, _b, id, req) => ({ ...planted(req), id }));
    deletePlanting.mockReset().mockResolvedValue(undefined);
  });

  it("will not start drawing without a crop", async () => {
    const vm = await makeVm();
    vm.setPlantingCrop(null);
    expect(vm.startPlantingDraw("rectangle")).toBe(false);
    expect(vm.plantingDraw).toBeNull();
  });

  it("saves a dragged rectangle in bed-local coordinates, even on a rotated bed", async () => {
    const vm = await makeVm();
    expect(vm.startPlantingDraw("rectangle")).toBe(true);
    drag(vm, { x: -0.5, y: -0.2 }, { x: 0.5, y: 0.2 });
    await flush();
    expect(createPlanting).toHaveBeenCalledTimes(1);
    const [garden, bed, request] = createPlanting.mock.calls[0];
    expect([garden, bed]).toEqual([5, 1]);
    expect(request.cropTypeId).toBe(7);
    expect(request.shapeType).toBe("rectangle");
    expect(request.geometry).toEqual({ x: 0, y: 0, width: 1, length: 0.4 });
    expect(vm.beds[0].plantings).toHaveLength(1);
    expect(vm.selectedPlantingId).toBe(vm.beds[0].plantings[0].id);
    expect(vm.plantingDraw).toBeNull();
    expect(vm.history.undo.at(-1)?.kind).toBe("plantingCreate");
  });

  it("fills the whole bed with one saved area and one undo step", async () => {
    const vm = await makeVm();
    expect(await vm.fillBed()).toBe(true);
    expect(createPlanting).toHaveBeenCalledTimes(1);
    const request = createPlanting.mock.calls[0][2];
    expect(request.shapeType).toBe("rectangle");
    expect(request.geometry).toEqual({ x: 0, y: 0, width: 2, length: 1 });
    expect(vm.beds[0].plantings).toHaveLength(1);
    expect(vm.selectedPlantingId).toBe(vm.beds[0].plantings[0].id);
    expect(vm.history.undo.at(-1)?.kind).toBe("plantingCreate");
  });

  it("will not fill without a crop, and adds a second area over an existing one", async () => {
    const vm = await makeVm();
    vm.setPlantingCrop(null);
    expect(await vm.fillBed()).toBe(false);
    expect(createPlanting).not.toHaveBeenCalled();
    vm.setPlantingCrop(tomato);
    await vm.fillBed();
    await vm.fillBed();
    expect(vm.beds[0].plantings).toHaveLength(2);
  });

  it("reports a failed fill and leaves the bed unchanged", async () => {
    const vm = await makeVm();
    createPlanting.mockRejectedValueOnce(new Error("boom"));
    expect(await vm.fillBed()).toBe(false);
    expect(vm.beds[0].plantings).toHaveLength(0);
    expect(vm.plantingError).toBeTruthy();
  });

  it("works on an unrotated bed too", async () => {
    const vm = await makeVm(0);
    vm.startPlantingDraw("rectangle");
    drag(vm, { x: 0, y: 0 }, { x: 0.8, y: 0.3 });
    await flush();
    expect(createPlanting.mock.calls[0][2].geometry).toEqual({ x: 0.4, y: 0.15, width: 0.8, length: 0.3 });
  });

  it("refuses a rectangle that leaves the bed and saves nothing", async () => {
    const vm = await makeVm();
    vm.startPlantingDraw("rectangle");
    drag(vm, { x: 0, y: 0 }, { x: 1.4, y: 0.2 });
    await flush();
    expect(createPlanting).not.toHaveBeenCalled();
    expect(vm.beds[0].plantings).toHaveLength(0);
    expect(vm.plantingRefusal).toMatch(/inside the bed/i);
  });

  it("draws a polygon corner by corner and closes it with Enter", async () => {
    const vm = await makeVm();
    vm.startPlantingDraw("polygon");
    click(vm, { x: -0.5, y: -0.2 });
    click(vm, { x: 0.5, y: -0.2 });
    click(vm, { x: 0, y: 0.3 });
    expect(vm.plantingVertices).toHaveLength(3);
    expect(vm.handleKey(key({ key: "Enter" }))).toBe(true);
    await flush();
    const request = createPlanting.mock.calls[0][2];
    expect(request.shapeType).toBe("polygon");
    expect(request.geometry.vertices).toHaveLength(3);
    expect(vm.beds[0].plantings[0].shape.kind).toBe("polygon");
  });

  it("refuses a polygon corner outside the bed", async () => {
    const vm = await makeVm();
    vm.startPlantingDraw("polygon");
    click(vm, { x: 0, y: 0 });
    click(vm, { x: 1.5, y: 0 });
    expect(vm.plantingVertices).toHaveLength(1);
    expect(vm.plantingRefusal).toMatch(/outside the bed/i);
    expect(createPlanting).not.toHaveBeenCalled();
  });

  it("Esc drops a draft first, then leaves draw mode", async () => {
    const vm = await makeVm();
    vm.startPlantingDraw("polygon");
    click(vm, { x: 0, y: 0 });
    vm.handleKey(key({ key: "Escape" }));
    expect(vm.plantingVertices).toHaveLength(0);
    expect(vm.plantingDraw).toBe("polygon");
    vm.handleKey(key({ key: "Escape" }));
    expect(vm.plantingDraw).toBeNull();
  });

  it("keeps hotkeys that belong to the search box away from the canvas", async () => {
    const vm = await makeVm();
    vm.startPlantingDraw("polygon");
    click(vm, { x: 0, y: 0 });
    expect(vm.handleKey(key({ key: "Backspace", editing: true }))).toBe(false);
    expect(vm.plantingVertices).toHaveLength(1);
  });

  it("shows nothing saved and an error when the server refuses", async () => {
    const vm = await makeVm();
    createPlanting.mockRejectedValueOnce({ response: { status: 400, data: { message: "nope" } } });
    vm.startPlantingDraw("rectangle");
    drag(vm, { x: 0, y: 0 }, { x: 0.5, y: 0.3 });
    await flush();
    expect(vm.beds[0].plantings).toHaveLength(0);
    expect(vm.plantingError).toBeTruthy();
  });

  describe("with an existing area", () => {
    const withArea = async () => {
      const vm = await makeVm();
      vm.startPlantingDraw("rectangle");
      drag(vm, { x: -0.5, y: -0.2 }, { x: 0.5, y: 0.2 });
      await flush();
      return vm;
    };

    it("moves the area by dragging it and saves the new place", async () => {
      const vm = await withArea();
      const id = vm.beds[0].plantings[0].id;
      vm.selectPlanting(null);
      const from = screen(vm, { x: 0, y: 0 });
      vm.beginPlantingMove(1, id, 1, "mouse", 0, from);
      vm.pointerDown(1, "mouse", 0, from);
      vm.pointerMove(1, screen(vm, { x: 0.3, y: 0.1 }));
      vm.pointerUp(1);
      await flush();
      expect(updatePlanting).toHaveBeenCalledTimes(1);
      const shape = vm.beds[0].plantings[0].shape;
      expect(shape).toMatchObject({ kind: "rectangle" });
      expect((shape as { x: number }).x).toBeCloseTo(0.3);
      expect(vm.history.undo.at(-1)?.kind).toBe("plantingEdit");
    });

    it("will not drag an area out of its bed", async () => {
      const vm = await withArea();
      const id = vm.beds[0].plantings[0].id;
      const from = screen(vm, { x: 0, y: 0 });
      vm.beginPlantingMove(1, id, 1, "mouse", 0, from);
      vm.pointerDown(1, "mouse", 0, from);
      vm.pointerMove(1, screen(vm, { x: 2, y: 0 }));
      vm.pointerUp(1);
      await flush();
      expect(updatePlanting).not.toHaveBeenCalled();
      expect((vm.beds[0].plantings[0].shape as { x: number }).x).toBe(0);
    });

    it("rolls a failed move back", async () => {
      const vm = await withArea();
      updatePlanting.mockRejectedValueOnce(new Error("boom"));
      const id = vm.beds[0].plantings[0].id;
      const from = screen(vm, { x: 0, y: 0 });
      vm.beginPlantingMove(1, id, 1, "mouse", 0, from);
      vm.pointerDown(1, "mouse", 0, from);
      vm.pointerMove(1, screen(vm, { x: 0.3, y: 0 }));
      vm.pointerUp(1);
      await flush();
      expect((vm.beds[0].plantings[0].shape as { x: number }).x).toBe(0);
      expect(vm.plantingError).toBeTruthy();
      expect(vm.history.undo.at(-1)?.kind).toBe("plantingCreate");
    });

    it("changes the crop", async () => {
      const vm = await withArea();
      expect(await vm.changeSelectedPlantingCrop(basil)).toBe(true);
      expect(updatePlanting.mock.calls[0][3].cropTypeId).toBe(8);
      expect(vm.beds[0].plantings[0].cropName).toBe("Basil");
    });

    it("puts the crop back when the change fails", async () => {
      const vm = await withArea();
      updatePlanting.mockRejectedValueOnce(new Error("boom"));
      expect(await vm.changeSelectedPlantingCrop(basil)).toBe(false);
      expect(vm.beds[0].plantings[0].cropName).toBe("Tomato");
    });

    it("deletes the area, and the Delete key does it too", async () => {
      const vm = await withArea();
      const id = vm.beds[0].plantings[0].id;
      expect(vm.handleKey(key({ key: "Delete" }))).toBe(true);
      await flush();
      expect(deletePlanting).toHaveBeenCalledWith(5, 1, id);
      expect(vm.beds[0].plantings).toHaveLength(0);
      expect(vm.beds).toHaveLength(1);
    });

    it("brings the area back when the delete fails", async () => {
      const vm = await withArea();
      deletePlanting.mockRejectedValueOnce(new Error("boom"));
      expect(await vm.deletePlanting(vm.beds[0].plantings[0].id)).toBe(false);
      expect(vm.beds[0].plantings).toHaveLength(1);
      expect(vm.plantingError).toBeTruthy();
    });

    it("warns about areas that are outside the bed after it was reshaped", async () => {
      const vm = await withArea();
      expect(vm.plantingsOutsideBed).toHaveLength(0);
      vm.beds[0].placement.shape = { kind: "rectangle", width: 0.5, length: 0.2 };
      expect(vm.plantingsOutsideBed).toHaveLength(1);
    });

    it("undoes and redoes create, edit and delete", async () => {
      const vm = await withArea();
      const id = vm.beds[0].plantings[0].id;
      await vm.changeSelectedPlantingCrop(basil);
      await vm.deletePlanting(id);
      expect(vm.beds[0].plantings).toHaveLength(0);

      // undo delete: re-created under a new id, with the history remapped
      await vm.undo();
      expect(vm.beds[0].plantings).toHaveLength(1);
      const newId = vm.beds[0].plantings[0].id;
      expect(newId).not.toBe(id);
      expect(vm.beds[0].plantings[0].cropName).toBe("Basil");

      // undo edit: back to Tomato, saved on the re-created area
      await vm.undo();
      expect(updatePlanting.mock.calls.at(-1)?.[2]).toBe(newId);
      expect(vm.beds[0].plantings[0].cropName).toBe("Tomato");

      // undo create: gone
      await vm.undo();
      expect(deletePlanting).toHaveBeenLastCalledWith(5, 1, newId);
      expect(vm.beds[0].plantings).toHaveLength(0);
      expect(vm.canUndo).toBe(false);

      // redo all three
      await vm.redo();
      expect(vm.beds[0].plantings).toHaveLength(1);
      await vm.redo();
      expect(vm.beds[0].plantings[0].cropName).toBe("Basil");
      await vm.redo();
      expect(vm.beds[0].plantings).toHaveLength(0);
      expect(vm.canRedo).toBe(false);
    });

    it("Ctrl+Z undoes a planting create", async () => {
      const vm = await withArea();
      vm.handleKey(key({ key: "z", ctrlKey: true }));
      await flush();
      expect(vm.beds[0].plantings).toHaveLength(0);
    });
  });
});
