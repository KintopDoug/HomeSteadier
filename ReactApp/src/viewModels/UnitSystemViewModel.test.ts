import { beforeEach, describe, expect, it, vi } from "vitest";
import { UsersApi } from "../api/UsersApi";
import { session } from "../stores/SessionStore";
import { UnitSystemViewModel } from "./UnitSystemViewModel";

// The real client needs a browser and a running API.
vi.mock("../api/UsersApi", () => ({ UsersApi: { updateUnitSystemAsync: vi.fn() } }));

const save = vi.mocked(UsersApi.updateUnitSystemAsync);

describe("UnitSystemViewModel", () => {
  beforeEach(() => {
    save.mockReset();
    session.signIn({ token: "t", user: { id: 1, unitSystem: "imperial" } });
  });

  it("updates at once and saves in the background", async () => {
    save.mockResolvedValue({});
    const vm = new UnitSystemViewModel();

    const done = vm.select("metric");
    expect(session.unitSystem).toBe("metric");
    await done;

    expect(save).toHaveBeenCalledWith({ unitSystem: "metric" });
    expect(session.unitSystem).toBe("metric");
    expect(vm.errorMessage).toBeNull();
  });

  it("reverts and reports an error when the save fails", async () => {
    save.mockRejectedValue(new Error("offline"));
    const vm = new UnitSystemViewModel();

    await vm.select("metric");

    expect(session.unitSystem).toBe("imperial");
    expect(vm.errorMessage).not.toBeNull();
  });

  it("does nothing when the unit is already selected", async () => {
    await new UnitSystemViewModel().select("imperial");

    expect(save).not.toHaveBeenCalled();
  });

  it("keeps the latest choice when an earlier save fails", async () => {
    save.mockRejectedValueOnce(new Error("offline")).mockResolvedValue({});
    const vm = new UnitSystemViewModel();

    vm.select("metric");
    await vm.select("imperial");

    expect(session.unitSystem).toBe("imperial");
    expect(vm.errorMessage).toBeNull();
  });

  it("reverts to the last accepted value when the latest save fails", async () => {
    save.mockResolvedValueOnce({}).mockRejectedValue(new Error("offline"));
    const vm = new UnitSystemViewModel();

    vm.select("metric");
    await vm.select("imperial");

    expect(session.unitSystem).toBe("metric");
    expect(vm.errorMessage).not.toBeNull();
  });
});
