import { beforeEach, describe, expect, it, vi } from "vitest";
import { GardenApi } from "../api/GardenApi";
import { session } from "../stores/SessionStore";
import { GardenViewModel } from "./GardenViewModel";
import { BedDraftFormViewModel } from "./BedDraftFormViewModel";

vi.mock("../api/GardenApi", () => ({
  GardenApi: { createBedAsync: vi.fn(), getForFarmAsync: vi.fn(), getBedsAsync: vi.fn() },
}));

const create = vi.mocked(GardenApi.createBedAsync);

const makeVm = async () => {
  vi.mocked(GardenApi.getForFarmAsync).mockResolvedValue({ id: 5 });
  vi.mocked(GardenApi.getBedsAsync).mockResolvedValue([]);
  const vm = new GardenViewModel(1);
  await vm.initialize();
  vm.viewport = { scale: 100, offsetX: 0, offsetY: 0 }; // 1 px = 1 cm
  return vm;
};

const drag = (vm: GardenViewModel, to: { x: number; y: number }, type = "mouse") => {
  vm.pointerDown(1, type, 0, { x: 0, y: 0 });
  vm.pointerMove(1, to);
  vm.pointerUp(1);
};

describe("drawing a rectangle", () => {
  beforeEach(() => {
    create.mockReset();
    session.signIn({ token: "t", user: { id: 1, unitSystem: "metric" } });
  });

  it("does nothing with the select tool", async () => {
    const vm = await makeVm();
    drag(vm, { x: 200, y: 100 });
    expect(vm.pending).toBeNull();
  });

  it("shows a live snapped size while dragging and opens the draft on release", async () => {
    const vm = await makeVm();
    vm.setTool("rectangle");
    vm.pointerDown(1, "pen", 0, { x: 0, y: 0 });
    vm.pointerMove(1, { x: 203, y: 98 });
    expect(vm.liveDraft?.shape).toMatchObject({ width: expect.closeTo(2, 9), length: expect.closeTo(1, 9) });
    vm.pointerUp(1);
    expect(vm.drawing).toBeNull();
    expect(vm.pending?.shape).toMatchObject({ kind: "rectangle" });
  });

  it("ignores a drag smaller than one step", async () => {
    const vm = await makeVm();
    vm.setTool("rectangle");
    drag(vm, { x: 4, y: 300 });
    expect(vm.pending).toBeNull();
  });

  it("Esc cancels a drag in progress and a pending draft", async () => {
    const vm = await makeVm();
    vm.setTool("rectangle");
    vm.pointerDown(1, "mouse", 0, { x: 0, y: 0 });
    vm.pointerMove(1, { x: 200, y: 100 });
    vm.escape();
    expect(vm.drawing).toBeNull();
    vm.pointerUp(1);
    expect(vm.pending).toBeNull();
    drag(vm, { x: 200, y: 100 });
    expect(vm.pending).not.toBeNull();
    vm.escape();
    expect(vm.pending).toBeNull();
  });

  it.each(["rectangle", "circle"] as const)("a single finger drags out a %s like a mouse", async (tool) => {
    const vm = await makeVm();
    vm.setTool(tool);
    expect(vm.pointerDown(1, "touch", 0, { x: 0, y: 0 })).toBe(true);
    vm.pointerMove(1, { x: 200, y: 100 });
    expect(vm.drawing).not.toBeNull();
    vm.pointerUp(1);
    expect(vm.drawing).toBeNull();
    expect(vm.pending).not.toBeNull();
  });

  it("a cancelled touch drag leaves no draft behind", async () => {
    const vm = await makeVm();
    vm.setTool("rectangle");
    vm.pointerDown(1, "touch", 0, { x: 0, y: 0 });
    vm.pointerMove(1, { x: 200, y: 100 });
    vm.pointerUp(1, true);
    expect(vm.drawing).toBeNull();
    expect(vm.pending).toBeNull();
  });

  it("a finger with the select tool draws nothing", async () => {
    const vm = await makeVm();
    expect(vm.pointerDown(1, "touch", 0, { x: 0, y: 0 })).toBe(false);
    expect(vm.drawing).toBeNull();
  });

  it("a second finger cancels the drawing (pinch)", async () => {
    const vm = await makeVm();
    vm.setTool("rectangle");
    vm.pointerDown(1, "touch", 0, { x: 0, y: 0 });
    vm.pointerMove(1, { x: 200, y: 100 });
    vm.pointerDown(2, "touch", 0, { x: 50, y: 50 });
    expect(vm.drawing).toBeNull();
    vm.pointerUp(2);
    vm.pointerUp(1);
    expect(vm.pending).toBeNull();
  });

  it("saves through the API at the drawn position, adds the bed, and cancel creates nothing", async () => {
    const vm = await makeVm();
    vm.setTool("rectangle");
    drag(vm, { x: 200, y: 100 });
    create.mockResolvedValue({ id: 9, name: "Herbs", shapeType: "rectangle", geometry: { width: 2, length: 1 }, positionX: 1, positionY: 0.5, rotationDeg: 0 });
    expect(await vm.saveBed("  Herbs ", 6, 2, 1)).toBe(true);
    expect(create).toHaveBeenCalledWith(5, {
      name: "Herbs",
      shapeType: "rectangle",
      geometry: { width: 2, length: 1 },
      sunlightHours: 6,
      positionX: expect.closeTo(1, 9),
      positionY: expect.closeTo(0.5, 9),
      rotationDeg: 0,
    });
    expect(vm.beds.map((b) => b.name)).toEqual(["Herbs"]);
    expect(vm.pending).toBeNull();

    drag(vm, { x: 300, y: 300 });
    vm.cancelDrawing();
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("ignores Esc while a save is in flight, so the draft is not lost mid-save", async () => {
    const vm = await makeVm();
    vm.setTool("rectangle");
    drag(vm, { x: 200, y: 100 });
    let resolve!: (v: Awaited<ReturnType<typeof GardenApi.createBedAsync>>) => void;
    create.mockReturnValue(new Promise((r) => (resolve = r)));
    const saving = vm.saveBed("Herbs", 6, 2, 1);
    vm.escape();
    expect(vm.pending).not.toBeNull();
    resolve({ id: 9, name: "Herbs", shapeType: "rectangle", geometry: { width: 2, length: 1 }, positionX: 1, positionY: 0.5, rotationDeg: 0 });
    expect(await saving).toBe(true);
    expect(vm.pending).toBeNull();
  });

  it("keeps the draft and shows the error when saving fails", async () => {
    const vm = await makeVm();
    vm.setTool("rectangle");
    drag(vm, { x: 200, y: 100 });
    create.mockRejectedValue(new Error("boom"));
    expect(await vm.saveBed("Herbs", 6, 2, 1)).toBe(false);
    expect(vm.pending).not.toBeNull();
    expect(vm.saveError).toBeTruthy();
  });
});

describe("BedDraftFormViewModel", () => {
  const draft = { shape: { kind: "rectangle" as const, width: 1.5, length: 0.8 }, position: { x: 0, y: 0 } };

  it("prefills the size in the active unit and requires a name", () => {
    const form = new BedDraftFormViewModel(draft, "metric");
    form.setName("");
    expect(form.width).toBe("1.50 m");
    expect(form.length).toBe("0.80 m");
    expect(form.submit()).toBeNull();
    expect(form.nameError).toBeTruthy();
    form.setName(" Beans ");
    expect(form.submit()).toMatchObject({ name: "Beans", sunlightHours: 6, width: 1.5, length: 0.8 });
  });

  it("prefills Bed #N above the highest numbered bed, ignoring other names", () => {
    expect(new BedDraftFormViewModel(draft, "metric", ["Bed #1", "Bed #3", "Herbs", "Bed #x"]).name).toBe("Bed #4");
  });

  it("defaults to Bed #1 when no bed has a numbered name", () => {
    expect(new BedDraftFormViewModel(draft, "metric", ["Herbs"]).name).toBe("Bed #1");
    expect(new BedDraftFormViewModel(draft, "metric").name).toBe("Bed #1");
  });

  it("saves the default name without an edit, and requires a name once cleared", () => {
    const form = new BedDraftFormViewModel(draft, "metric", ["Bed #1"]);
    expect(form.nameError).toBeNull();
    expect(form.submit()).toMatchObject({ name: "Bed #2" });
    form.setName("");
    expect(form.nameError).toBe("Name is required.");
    expect(form.submit()).toBeNull();
  });

  it("rejects bad sizes and sunlight", () => {
    const form = new BedDraftFormViewModel(draft, "metric");
    form.setName("x");
    form.setWidth("abc");
    expect(form.submit()).toBeNull();
    form.setWidth("1");
    form.setSunlightHours("30");
    expect(form.submit()).toBeNull();
  });
});

describe("drawing a circle", () => {
  beforeEach(() => {
    create.mockReset();
    session.signIn({ token: "t", user: { id: 1, unitSystem: "metric" } });
  });

  it("drags from the centre, shows the live diameter, and saves as a circle", async () => {
    const vm = await makeVm();
    vm.setTool("circle");
    vm.pointerDown(1, "mouse", 0, { x: 100, y: 100 });
    vm.pointerMove(1, { x: 160, y: 100 });
    expect(vm.liveDraft?.shape).toMatchObject({ kind: "circle", radius: expect.closeTo(0.6, 9) });
    vm.pointerUp(1);
    expect(vm.pending?.shape.kind).toBe("circle");
    const form = new BedDraftFormViewModel(vm.pending!, "metric");
    expect(form.isCircle).toBe(true);
    form.setName("Round");
    expect(form.width).toBe("1.20 m");
    expect(form.submit()).toMatchObject({ width: 1.2 });
    create.mockResolvedValue({ id: 9, name: "Round", shapeType: "circle", geometry: { radius: 0.6 }, positionX: 1, positionY: 1, rotationDeg: 0 });
    expect(await vm.saveBed("Round", 6, 1.2, 1.2)).toBe(true);
    expect(create).toHaveBeenCalledWith(5, {
      name: "Round",
      shapeType: "circle",
      geometry: { radius: 0.6 },
      sunlightHours: 6,
      positionX: expect.closeTo(1, 9),
      positionY: expect.closeTo(1, 9),
      rotationDeg: 0,
    });
  });

  it("ignores tiny drags and Esc cancels", async () => {
    const vm = await makeVm();
    vm.setTool("circle");
    drag(vm, { x: 2, y: 0 });
    expect(vm.pending).toBeNull();
    vm.pointerDown(1, "mouse", 0, { x: 0, y: 0 });
    vm.pointerMove(1, { x: 80, y: 0 });
    vm.escape();
    vm.pointerUp(1);
    expect(vm.pending).toBeNull();
  });
});
