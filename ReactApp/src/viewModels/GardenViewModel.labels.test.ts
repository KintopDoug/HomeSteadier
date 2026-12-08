import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GardenViewModel } from "./GardenViewModel";

vi.mock("../api/GardenApi", () => ({
  GardenApi: { updateBedAsync: vi.fn(), getForFarmAsync: vi.fn(), getBedsAsync: vi.fn() },
}));

describe("dimension labels toggle", () => {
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
    expect(new GardenViewModel(1).dimensionLabelsVisible).toBe(true);
  });

  it("hides and shows, and a new view model remembers it", () => {
    const vm = new GardenViewModel(1);
    vm.setDimensionLabelsVisible(false);
    expect(vm.dimensionLabelsVisible).toBe(false);
    expect(new GardenViewModel(1).dimensionLabelsVisible).toBe(false);
    vm.setDimensionLabelsVisible(true);
    expect(new GardenViewModel(1).dimensionLabelsVisible).toBe(true);
  });

  it("still works for the session when storage throws", () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
    const vm = new GardenViewModel(1);
    expect(vm.dimensionLabelsVisible).toBe(true);
    vm.setDimensionLabelsVisible(false);
    expect(vm.dimensionLabelsVisible).toBe(false);
  });

  it("does not touch the grid toggles", () => {
    const vm = new GardenViewModel(1);
    const { gridVisible, snapGridVisible } = vm;
    vm.setDimensionLabelsVisible(false);
    expect(vm.gridVisible).toBe(gridVisible);
    expect(vm.snapGridVisible).toBe(snapGridVisible);
  });
});

describe("polygon edge labels", () => {
  it("show only for the selected bed", () => {
    const vm = new GardenViewModel(1);
    vm.selectedBedId = 2;
    expect(vm.showsPolygonEdgeLabels(2)).toBe(true);
    expect(vm.showsPolygonEdgeLabels(3)).toBe(false);
    vm.selectedBedId = null;
    expect(vm.showsPolygonEdgeLabels(2)).toBe(false);
  });
});
