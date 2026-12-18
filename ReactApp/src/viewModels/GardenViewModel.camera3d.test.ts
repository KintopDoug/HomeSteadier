import { beforeEach, describe, expect, it, vi } from "vitest";
import { GardenApi } from "../api/GardenApi";
import { session } from "../stores/SessionStore";
import { GardenViewModel, type KeyInput } from "./GardenViewModel";

vi.mock("../api/GardenApi", () => ({
  GardenApi: { updateBedAsync: vi.fn(), getForFarmAsync: vi.fn(), getBedsAsync: vi.fn() },
}));

const update = vi.mocked(GardenApi.updateBedAsync);

const makeVm = async () => {
  vi.mocked(GardenApi.getForFarmAsync).mockResolvedValue({ id: 5 });
  vi.mocked(GardenApi.getBedsAsync).mockResolvedValue([
    { id: 1, name: "Bed 1", shapeType: "rectangle", geometry: { width: 2, length: 1 }, sunlightHours: 6, positionX: 0, positionY: 0, rotationDeg: 0 },
  ]);
  const vm = new GardenViewModel(1);
  await vm.initialize();
  vm.selectedBedId = 1;
  return vm;
};

const key = (code: string, overrides: Partial<KeyInput> = {}): KeyInput => ({
  key: code.startsWith("Arrow") ? code : code === "Equal" ? "=" : code,
  code,
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  editing: false,
  typing: false,
  ...overrides,
});

const flush = () => new Promise((r) => setTimeout(r, 0));

describe("3D keyboard navigation (prototype)", () => {
  beforeEach(() => {
    update.mockReset();
    update.mockResolvedValue({});
    session.signIn({ token: "t", user: { id: 1, unitSystem: "metric" } });
  });

  it("in 3D an arrow key is held for the camera and does not nudge the selected bed", async () => {
    const vm = await makeVm();
    vm.setViewMode("3d");
    expect(vm.handleKey(key("ArrowUp"))).toBe(true);
    expect(vm.cameraKeys.has("ArrowUp")).toBe(true);
    expect(vm.selectedBed!.placement.position).toEqual({ x: 0, y: 0 });
    await flush();
    expect(update).not.toHaveBeenCalled();
  });

  it("W/A/S/D are camera keys in 3D but do nothing in the 2D plan", async () => {
    const vm = await makeVm();
    expect(vm.handleKey(key("KeyW", { key: "w" }))).toBe(false);
    vm.setViewMode("3d");
    for (const code of ["KeyW", "KeyA", "KeyS", "KeyD"]) expect(vm.handleKey(key(code, { key: code.slice(3).toLowerCase() }))).toBe(true);
    expect([...vm.cameraKeys].sort()).toEqual(["KeyA", "KeyD", "KeyS", "KeyW"]);
    expect(vm.handleKey(key("KeyS", { key: "s", ctrlKey: true }))).toBe(false); // Ctrl+S stays the browser's
    expect(vm.selectedBed!.placement.position).toEqual({ x: 0, y: 0 });
  });

  it("releasing the key stops it, and so does the window losing focus", async () => {
    const vm = await makeVm();
    vm.setViewMode("3d");
    vm.handleKey(key("ArrowLeft"));
    vm.handleKey(key("Equal"));
    vm.handleKeyUp("ArrowLeft");
    expect([...vm.cameraKeys]).toEqual(["Equal"]);
    vm.releaseKeys();
    expect(vm.cameraKeys.size).toBe(0);
  });

  it("tracks Shift for turning but leaves the Shift press to the browser", async () => {
    const vm = await makeVm();
    vm.setViewMode("3d");
    expect(vm.handleKey(key("ShiftLeft", { key: "Shift", shiftKey: true }))).toBe(false);
    expect(vm.cameraKeys.has("ShiftLeft")).toBe(true);
  });

  it("ignores camera keys while typing in a field or with Alt, Ctrl or Meta", async () => {
    const vm = await makeVm();
    vm.setViewMode("3d");
    expect(vm.handleKey(key("ArrowUp", { editing: true }))).toBe(false);
    expect(vm.handleKey(key("ArrowUp", { ctrlKey: true }))).toBe(false);
    expect(vm.handleKey(key("ArrowUp", { altKey: true }))).toBe(false);
    expect(vm.handleKey(key("ArrowUp", { metaKey: true }))).toBe(false);
    expect(vm.cameraKeys.size).toBe(0);
  });

  it("back in the 2D plan, held keys are dropped and arrows nudge the bed again", async () => {
    const vm = await makeVm();
    vm.setViewMode("3d");
    vm.handleKey(key("ArrowRight"));
    vm.setViewMode("2d");
    expect(vm.cameraKeys.size).toBe(0);
    expect(vm.handleKey(key("ArrowRight"))).toBe(true);
    expect(vm.cameraKeys.size).toBe(0);
    expect(vm.selectedBed!.placement.position.x).toBeGreaterThan(0);
  });
});
