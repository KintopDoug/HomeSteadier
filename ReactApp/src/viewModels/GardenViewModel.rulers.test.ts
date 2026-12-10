import { beforeEach, describe, expect, it, vi } from "vitest";
import { GardenApi } from "../api/GardenApi";
import { session } from "../stores/SessionStore";
import { GardenViewModel, type KeyInput } from "./GardenViewModel";

vi.mock("../api/GardenApi", () => ({
  GardenApi: {
    createBedAsync: vi.fn(),
    updateBedAsync: vi.fn(),
    deleteBedAsync: vi.fn(),
    getForFarmAsync: vi.fn(),
    getBedsAsync: vi.fn(),
  },
}));

const bed = {
  id: 1,
  name: "Bed",
  shapeType: "rectangle",
  geometry: { width: 2, length: 1 },
  sunlightHours: 6,
  positionX: 5,
  positionY: 5,
  rotationDeg: 0,
};

const makeVm = async () => {
  vi.mocked(GardenApi.getForFarmAsync).mockResolvedValue({ id: 5 });
  vi.mocked(GardenApi.getBedsAsync).mockResolvedValue([bed]);
  const vm = new GardenViewModel(1);
  await vm.initialize();
  vm.viewport = { scale: 100, offsetX: 0, offsetY: 0 }; // 1 px = 1 cm
  vm.setTool("ruler");
  return vm;
};

const drag = (vm: GardenViewModel, from: { x: number; y: number }, to: { x: number; y: number }, id = 1, type = "mouse") => {
  vm.pointerDown(id, type, 0, from);
  vm.pointerMove(id, to);
  vm.pointerUp(id);
};

const esc: KeyInput = { key: "Escape", code: "Escape", altKey: false, ctrlKey: false, metaKey: false, editing: false, typing: false };

const noApiCalls = () => {
  for (const fn of [GardenApi.createBedAsync, GardenApi.updateBedAsync, GardenApi.deleteBedAsync]) expect(fn).not.toHaveBeenCalled();
};

describe("rulers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    session.signIn({ token: "t", user: { id: 1, unitSystem: "metric" } });
  });

  it("draws a free, unsnapped ruler with a live length, and keeps the tool", async () => {
    const vm = await makeVm();
    vm.pointerDown(1, "mouse", 0, { x: 13, y: 7 });
    vm.pointerMove(1, { x: 113, y: 7 });
    expect(vm.rulerDraftLength).toBeCloseTo(1, 9);
    expect(vm.rulerDraft?.snapped).toBe(false);
    vm.pointerUp(1);
    expect(vm.rulers).toHaveLength(1);
    expect(vm.rulers[0].start).toEqual({ x: 0.13, y: 0.07 });
    expect(vm.rulers[0].end.x).toBeCloseTo(1.13, 9);
    expect(vm.tool).toBe("ruler");
    noApiCalls();
  });

  it("works with a pen and a single finger", async () => {
    const vm = await makeVm();
    drag(vm, { x: 0, y: 0 }, { x: 100, y: 0 }, 1, "pen");
    drag(vm, { x: 0, y: 50 }, { x: 100, y: 50 }, 2, "touch");
    expect(vm.rulers).toHaveLength(2);
  });

  it("a second finger cancels the ruler in progress", async () => {
    const vm = await makeVm();
    vm.pointerDown(1, "touch", 0, { x: 0, y: 0 });
    vm.pointerMove(1, { x: 50, y: 0 });
    vm.pointerDown(2, "touch", 0, { x: 100, y: 100 });
    expect(vm.rulerDraft).toBeNull();
    vm.pointerUp(2);
    vm.pointerUp(1);
    expect(vm.rulers).toHaveLength(0);
  });

  it("space-drag and middle-drag pan instead of drawing", async () => {
    const vm = await makeVm();
    vm.setSpaceDown(true);
    drag(vm, { x: 0, y: 0 }, { x: 100, y: 0 });
    vm.setSpaceDown(false);
    vm.pointerDown(1, "mouse", 1, { x: 0, y: 0 });
    vm.pointerMove(1, { x: 30, y: 0 });
    vm.pointerUp(1);
    expect(vm.rulers).toHaveLength(0);
    expect(vm.viewport.offsetX).toBe(130); // 100 from space-drag, 30 from middle-drag
  });

  it("a tap under about 5 px creates nothing", async () => {
    const vm = await makeVm();
    drag(vm, { x: 10, y: 10 }, { x: 13, y: 12 });
    expect(vm.rulers).toHaveLength(0);
    drag(vm, { x: 10, y: 10 }, { x: 16, y: 10 });
    expect(vm.rulers).toHaveLength(1);
  });

  it("Esc cancels a ruler in progress", async () => {
    const vm = await makeVm();
    vm.pointerDown(1, "mouse", 0, { x: 0, y: 0 });
    vm.pointerMove(1, { x: 100, y: 0 });
    vm.handleKey(esc);
    expect(vm.rulerDraft).toBeNull();
    vm.pointerUp(1);
    expect(vm.rulers).toHaveLength(0);
  });

  it("Shift locks the angle", async () => {
    const vm = await makeVm();
    vm.pointerDown(1, "mouse", 0, { x: 0, y: 0 });
    vm.pointerMove(1, { x: 100, y: 10 }, true);
    expect(vm.rulerDraft?.end.y).toBe(0);
    vm.pointerUp(1);
    expect(vm.rulers[0].end.y).toBe(0);
  });

  it("snaps only the start to a bed edge, and shows it", async () => {
    const vm = await makeVm(); // bed spans x 4..6, y 4.5..5.5
    vm.pointerDown(1, "mouse", 0, { x: 606, y: 480 }); // 6 px outside the right edge
    expect(vm.rulerDraft?.snapped).toBe(true);
    expect(vm.rulerDraft?.start.x).toBeCloseTo(6, 9);
    vm.pointerMove(1, { x: 706, y: 480 });
    expect(vm.rulerDraft?.start.x).toBeCloseTo(6, 9);
    expect(vm.rulerDraft?.end).toEqual({ x: 7.06, y: 4.8 });
    vm.pointerUp(1);
    // Moving the bed afterwards leaves the ruler where it was.
    vm.beds[0].placement.position = { x: 0, y: 0 };
    expect(vm.rulers[0].start.x).toBeCloseTo(6, 9);
  });

  it("pressing on a bed or its handles draws and does not select, move or reshape it", async () => {
    const vm = await makeVm();
    vm.beginMove(1, 1, "mouse", 0, { x: 500, y: 500 });
    expect(vm.selectedBedId).toBeNull();
    drag(vm, { x: 500, y: 500 }, { x: 560, y: 520 });
    vm.clickBed(1);
    expect(vm.selectedBedId).toBeNull();
    expect(vm.rulers).toHaveLength(1);
    expect(vm.beds[0].placement.position).toEqual({ x: 5, y: 5 });
    vm.setTool("select");
    vm.selectBed(1);
    vm.setTool("ruler");
    vm.beginHandle({ kind: "radius" }, 1, 0);
    vm.beginRotate(1, 0);
    expect(vm.isBedInteracting).toBe(false);
    noApiCalls();
  });

  it("keeps several rulers, removes one, clears all, and survives a tool switch", async () => {
    const vm = await makeVm();
    drag(vm, { x: 0, y: 0 }, { x: 100, y: 0 });
    drag(vm, { x: 0, y: 50 }, { x: 100, y: 50 });
    drag(vm, { x: 0, y: 90 }, { x: 100, y: 90 });
    expect(vm.rulers).toHaveLength(3);
    const [first, second, third] = vm.rulers.map((r) => r.id);
    vm.removeRuler(second);
    expect(vm.rulers.map((r) => r.id)).toEqual([first, third]);
    vm.setTool("select");
    expect(vm.rulers).toHaveLength(2);
    vm.clearRulers();
    expect(vm.rulers).toHaveLength(0);
  });

  it("with another tool, rulers do not block selecting or moving beds, and are not undo history", async () => {
    const vm = await makeVm();
    drag(vm, { x: 500, y: 500 }, { x: 600, y: 500 });
    vm.setTool("select");
    vm.beginMove(1, 2, "mouse", 0, { x: 500, y: 500 });
    expect(vm.selectedBedId).toBe(1);
    expect(vm.isBedInteracting).toBe(true);
    vm.pointerUp(2, true);
    expect(vm.canUndo).toBe(false);
    expect(vm.canRedo).toBe(false);
    expect(vm.rulers).toHaveLength(1);
  });

  it("does not touch localStorage or the API, and each view model starts with none", async () => {
    const vm = await makeVm();
    const storage = { getItem: vi.fn(() => null), setItem: vi.fn(), removeItem: vi.fn() };
    vi.stubGlobal("localStorage", storage);
    drag(vm, { x: 0, y: 0 }, { x: 100, y: 0 });
    vi.unstubAllGlobals();
    expect(storage.setItem).not.toHaveBeenCalled();
    noApiCalls();
    expect(new GardenViewModel(2).rulers).toEqual([]);
  });

  describe("editing placed rulers (#180)", () => {
    const place = async () => {
      const vm = await makeVm();
      drag(vm, { x: 100, y: 400 }, { x: 300, y: 400 }); // 2 m ruler, y = 4 m
      return vm;
    };

    it("drags one endpoint and updates the length live", async () => {
      const vm = await place();
      const id = vm.rulers[0].id;
      vm.beginRulerEdit(id, "end", 2, 0, { x: 300, y: 400 });
      vm.pointerDown(2, "mouse", 0, { x: 300, y: 400 });
      vm.pointerMove(2, { x: 400, y: 400 });
      expect(vm.rulers[0].start).toEqual({ x: 1, y: 4 });
      expect(rulerLengthOf(vm)).toBeCloseTo(3, 9);
      vm.pointerUp(2);
      expect(vm.rulers).toHaveLength(1);
      expect(rulerLengthOf(vm)).toBeCloseTo(3, 9);
      noApiCalls();
    });

    it("moves the whole ruler without changing length or angle", async () => {
      const vm = await place();
      vm.beginRulerEdit(vm.rulers[0].id, "move", 2, 0, { x: 200, y: 400 });
      vm.pointerDown(2, "mouse", 0, { x: 200, y: 400 });
      vm.pointerMove(2, { x: 250, y: 450 });
      vm.pointerUp(2);
      expect(vm.rulers[0].start).toEqual({ x: 1.5, y: 4.5 });
      expect(vm.rulers[0].end).toEqual({ x: 3.5, y: 4.5 });
    });

    it("rotates around the centre, and Shift locks the angle", async () => {
      const vm = await place();
      vm.beginRulerEdit(vm.rulers[0].id, "rotate", 2, 0, { x: 200, y: 372 });
      vm.pointerDown(2, "mouse", 0, { x: 200, y: 372 });
      vm.pointerMove(2, { x: 210, y: 200 }, true);
      vm.pointerUp(2);
      const r = vm.rulers[0];
      expect(rulerLengthOf(vm)).toBeCloseTo(2, 9);
      expect(r.start.y).toBeCloseTo(4, 9);
      expect(r.end.y).toBeCloseTo(4, 9);
      expect((r.start.x + r.end.x) / 2).toBeCloseTo(2, 9);
    });

    it("does not start a new ruler when a handle is pressed, and Esc restores the ruler", async () => {
      const vm = await place();
      const before = vm.rulers[0];
      vm.beginRulerEdit(before.id, "move", 2, 0, { x: 200, y: 400 });
      expect(vm.pointerDown(2, "mouse", 0, { x: 200, y: 400 })).toBe(true);
      expect(vm.rulerDraft).toBeNull();
      vm.pointerMove(2, { x: 300, y: 500 });
      vm.handleKey(esc);
      expect(vm.rulers).toEqual([before]);
      vm.pointerUp(2);
      expect(vm.rulers).toEqual([before]);
    });

    it("ignores handle presses unless the Ruler tool is active", async () => {
      const vm = await place();
      vm.setTool("select");
      vm.beginRulerEdit(vm.rulers[0].id, "move", 2, 0, { x: 200, y: 400 });
      expect(vm.rulerEdit).toBeNull();
    });
  });
});

const rulerLengthOf = (vm: GardenViewModel) => Math.hypot(vm.rulers[0].end.x - vm.rulers[0].start.x, vm.rulers[0].end.y - vm.rulers[0].start.y);
