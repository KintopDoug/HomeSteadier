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
  vm.setTool("polygon");
  return vm;
};

let nextId = 1;
const click = (vm: GardenViewModel, x: number, y: number, shift = false, type = "mouse") => {
  const id = nextId++;
  vm.pointerMove(id, { x, y }, shift);
  vm.pointerDown(id, type, 0, { x, y });
  vm.pointerUp(id);
};
const key = (vm: GardenViewModel, k: string) =>
  vm.handleKey({ key: k, code: k, altKey: false, ctrlKey: false, metaKey: false, editing: false, typing: false });

describe("drawing a polygon", () => {
  beforeEach(() => {
    create.mockReset();
    session.signIn({ token: "t", user: { id: 1, unitSystem: "metric" } });
  });

  it("each click adds a snapped corner and shows the live edge length", async () => {
    const vm = await makeVm();
    click(vm, 103, 98);
    expect(vm.polygonVertices).toHaveLength(1);
    expect(vm.polygonVertices[0].x).toBeCloseTo(1, 9);
    vm.pointerMove(99, { x: 403, y: 98 });
    expect(vm.polygonPreview?.length).toBeCloseTo(3, 6);
    expect(vm.polygonPreview?.valid).toBe(true);
    click(vm, 400, 100);
    expect(vm.polygonVertices).toHaveLength(2);
  });

  it("a drag is not a click", async () => {
    const vm = await makeVm();
    vm.pointerDown(1, "mouse", 0, { x: 0, y: 0 });
    vm.pointerMove(1, { x: 80, y: 0 });
    vm.pointerUp(1);
    expect(vm.polygonVertices).toHaveLength(0);
  });

  it("a touch tap adds a corner", async () => {
    const vm = await makeVm();
    click(vm, 100, 100, false, "touch");
    expect(vm.polygonVertices).toHaveLength(1);
  });

  it("Shift locks the edge angle", async () => {
    const vm = await makeVm();
    click(vm, 0, 0);
    click(vm, 200, 0);
    vm.pointerMove(99, { x: 215, y: 300 }, true);
    expect(vm.polygonPreview?.point.x).toBeCloseTo(2, 6);
    expect(vm.polygonPreview?.point.y).toBeCloseTo(3, 6);
  });

  it("closes by clicking the first corner, with Enter, and needs 3 corners", async () => {
    const vm = await makeVm();
    click(vm, 0, 0);
    click(vm, 200, 0);
    key(vm, "Enter");
    expect(vm.pending).toBeNull();
    expect(vm.polygonRefusal).toMatch(/at least 3/);
    click(vm, 200, 200);
    click(vm, 3, 2); // within 10 px of the first corner
    expect(vm.pending?.shape).toEqual({ kind: "polygon", vertices: [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 2 }] });
    expect(vm.polygonVertices).toHaveLength(0);

    vm.cancelDrawing();
    click(vm, 0, 0);
    click(vm, 200, 0);
    click(vm, 200, 200);
    expect(key(vm, "Enter")).toBe(true);
    expect(vm.pending).not.toBeNull();
  });

  it("Backspace removes the last corner and Esc cancels", async () => {
    const vm = await makeVm();
    click(vm, 0, 0);
    click(vm, 200, 0);
    expect(key(vm, "Backspace")).toBe(true);
    expect(vm.polygonVertices).toHaveLength(1);
    vm.escape();
    expect(vm.polygonVertices).toHaveLength(0);
    expect(key(vm, "Backspace")).toBe(false);
  });

  it("refuses a corner that would make edges cross", async () => {
    const vm = await makeVm();
    click(vm, 0, 0);
    click(vm, 400, 0);
    click(vm, 400, 400);
    click(vm, 100, 400);
    vm.pointerMove(99, { x: 100, y: -200 });
    expect(vm.polygonPreview?.valid).toBe(false);
    click(vm, 100, -200);
    expect(vm.polygonVertices).toHaveLength(4);
    expect(vm.polygonRefusal).toMatch(/cross/);
    click(vm, 100, 200);
    expect(vm.polygonVertices).toHaveLength(5);
    expect(vm.polygonRefusal).toBeNull();
  });

  it("stops at 50 corners", async () => {
    const vm = await makeVm();
    // A zig-zag that never crosses itself.
    for (let i = 0; i < 52; i++) click(vm, i * 100, i % 2 === 0 ? 0 : 100 + i * 10);
    expect(vm.polygonVertices.length).toBeLessThanOrEqual(50);
  });

  it("saves a polygon with bed-local vertices and the bounding-box origin", async () => {
    const vm = await makeVm();
    click(vm, 300, 500);
    click(vm, 700, 500);
    click(vm, 700, 800);
    click(vm, 300, 500);
    expect(vm.pending?.position).toEqual({ x: 3, y: 5 });
    const form = new BedDraftFormViewModel(vm.pending!, "metric");
    form.setName("Tri");
    const values = form.submit();
    expect(values).not.toBeNull();
    create.mockResolvedValue({ id: 9, name: "Tri", shapeType: "polygon", geometry: { vertices: [] }, sunlightHours: 6, positionX: 3, positionY: 5, rotationDeg: 0 });
    expect(await vm.saveBed(values!.name, values!.sunlightHours, values!.width, values!.length)).toBe(true);
    expect(create).toHaveBeenCalledWith(
      5,
      expect.objectContaining({
        shapeType: "polygon",
        positionX: 3,
        positionY: 5,
        geometry: { vertices: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }] },
      }),
    );
  });

  it("does not save a self-intersecting outline", async () => {
    const vm = await makeVm();
    vm.pending = { shape: { kind: "polygon", vertices: [{ x: 0, y: 0 }, { x: 2, y: 2 }, { x: 2, y: 0 }, { x: 0, y: 2 }] }, position: { x: 0, y: 0 } };
    expect(await vm.saveBed("x", 6, 0, 0)).toBe(false);
    expect(create).not.toHaveBeenCalled();
    expect(vm.saveError).toMatch(/cross/);
  });
});
