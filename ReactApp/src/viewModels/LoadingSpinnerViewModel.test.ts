import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LOADING_SPINNER_DELAY_MS, LoadingSpinnerViewModel } from "./LoadingSpinnerViewModel";

describe("LoadingSpinnerViewModel", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("stays hidden until the delay has passed", () => {
    const vm = new LoadingSpinnerViewModel();
    vm.start();
    vi.advanceTimersByTime(LOADING_SPINNER_DELAY_MS - 1);
    expect(vm.isVisible).toBe(false);
    vi.advanceTimersByTime(1);
    expect(vm.isVisible).toBe(true);
  });

  it("never shows when stopped before the delay (fast load)", () => {
    const vm = new LoadingSpinnerViewModel();
    vm.start();
    vi.advanceTimersByTime(LOADING_SPINNER_DELAY_MS - 50);
    vm.stop();
    vi.advanceTimersByTime(1000);
    expect(vm.isVisible).toBe(false);
  });
});
