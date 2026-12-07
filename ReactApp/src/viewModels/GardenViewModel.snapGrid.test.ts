import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GardenViewModel } from "./GardenViewModel";

vi.mock("../api/GardenApi", () => ({
  GardenApi: { updateBedAsync: vi.fn(), getForFarmAsync: vi.fn(), getBedsAsync: vi.fn() },
}));

describe("snap grid toggle", () => {
  let data: Map<string, string>;
  beforeEach(() => {
    data = new Map();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("is on by default", () => {
    expect(new GardenViewModel(1).snapGridVisible).toBe(true);
  });

  it("toggles and is remembered by a new view model", () => {
    const vm = new GardenViewModel(1);
    vm.setSnapGridVisible(false);
    expect(vm.snapGridVisible).toBe(false);
    expect(new GardenViewModel(1).snapGridVisible).toBe(false);
    vm.setSnapGridVisible(true);
    expect(new GardenViewModel(1).snapGridVisible).toBe(true);
  });

  it("still works for the session when storage throws", () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
    const vm = new GardenViewModel(1);
    expect(vm.snapGridVisible).toBe(true);
    vm.setSnapGridVisible(false);
    expect(vm.snapGridVisible).toBe(false);
  });

  it("is independent of the in-bed Grid toggle", () => {
    const vm = new GardenViewModel(1);
    for (const snap of [true, false]) {
      for (const grid of [true, false]) {
        vm.setSnapGridVisible(snap);
        vm.setGridVisible(grid);
        expect(vm.snapGridVisible).toBe(snap);
        expect(vm.gridVisible).toBe(grid);
        vm.setGridVisible(!grid);
        expect(vm.snapGridVisible).toBe(snap);
        vm.setSnapGridVisible(!snap);
        expect(vm.gridVisible).toBe(!grid);
      }
    }
    expect(data.get("gardenGridVisible")).toBeDefined();
    expect(data.get("gardenSnapGridVisible")).toBeDefined();
  });
});
