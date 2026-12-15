import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CropApi } from "../api/CropApi";
import { CROP_SEARCH_DEBOUNCE_MS, CROP_SEARCH_LIMIT, CropSearchViewModel } from "./CropSearchViewModel";

vi.mock("../api/CropApi", () => ({ CropApi: { searchAsync: vi.fn() } }));
const search = vi.mocked(CropApi.searchAsync);

describe("CropSearchViewModel", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    search.mockReset().mockResolvedValue([]);
  });
  afterEach(() => vi.useRealTimers());

  it("loads the first crops on initialize", async () => {
    search.mockResolvedValue([{ id: 1, name: "Basil", spacingInches: 12 }]);
    const vm = new CropSearchViewModel();
    await vm.initialize();
    expect(search).toHaveBeenCalledWith({ search: undefined, limit: CROP_SEARCH_LIMIT });
    expect(vm.options).toEqual([{ id: 1, name: "Basil", spacingInches: 12 }]);
  });

  it("waits for typing to pause, then searches once", async () => {
    const vm = new CropSearchViewModel();
    vm.setQuery("t");
    vm.setQuery("to");
    vm.setQuery("tom");
    expect(vm.query).toBe("tom");
    await vi.advanceTimersByTimeAsync(CROP_SEARCH_DEBOUNCE_MS - 1);
    expect(search).not.toHaveBeenCalled();
    search.mockResolvedValue([{ id: 7, name: "Tomato", spacingInches: null }]);
    await vi.advanceTimersByTimeAsync(1);
    expect(search).toHaveBeenCalledTimes(1);
    expect(search).toHaveBeenCalledWith({ search: "tom", limit: CROP_SEARCH_LIMIT });
    expect(vm.options.map((o) => o.name)).toEqual(["Tomato"]);
    expect(vm.options[0].spacingInches).toBeNull();
    expect(vm.isLoading).toBe(false);
  });

  it("ignores a slow answer to an older query", async () => {
    let resolveOld: (v: never[]) => void = () => {};
    search.mockImplementationOnce(() => new Promise((r) => (resolveOld = r)));
    const vm = new CropSearchViewModel();
    vm.setQuery("to");
    await vi.advanceTimersByTimeAsync(CROP_SEARCH_DEBOUNCE_MS);
    search.mockResolvedValueOnce([{ id: 7, name: "Tomato" }]);
    vm.setQuery("tom");
    await vi.advanceTimersByTimeAsync(CROP_SEARCH_DEBOUNCE_MS);
    resolveOld([]);
    await vi.advanceTimersByTimeAsync(0);
    expect(vm.options.map((o) => o.name)).toEqual(["Tomato"]);
  });

  it("reports a failed search and clears the options", async () => {
    search.mockRejectedValue(new Error("down"));
    const vm = new CropSearchViewModel();
    await vm.initialize();
    expect(vm.errorMessage).toBeTruthy();
    expect(vm.options).toEqual([]);
  });

  it("showText changes the box without searching", async () => {
    const vm = new CropSearchViewModel();
    vm.setQuery("tom");
    vm.showText("Tomato");
    await vi.advanceTimersByTimeAsync(CROP_SEARCH_DEBOUNCE_MS * 2);
    expect(vm.query).toBe("Tomato");
  });

  it("dispose cancels a pending search", async () => {
    const vm = new CropSearchViewModel();
    vm.setQuery("tom");
    vm.dispose();
    await vi.advanceTimersByTimeAsync(CROP_SEARCH_DEBOUNCE_MS * 2);
    expect(search).not.toHaveBeenCalled();
  });
});
