import { beforeEach, describe, expect, it, vi } from "vitest";
import { FarmApi } from "../api/FarmApi";
import { FarmRoleTypesApi } from "../api/FarmRoleTypesApi";
import { FarmMembersViewModel } from "./FarmMembersViewModel";

vi.mock("../api/FarmApi", () => ({ FarmApi: { getMembersAsync: vi.fn() } }));
vi.mock("../api/FarmRoleTypesApi", () => ({ FarmRoleTypesApi: { getAllAsync: vi.fn() } }));
const getMembers = vi.mocked(FarmApi.getMembersAsync);
const getRoles = vi.mocked(FarmRoleTypesApi.getAllAsync);

describe("FarmMembersViewModel loading flag", () => {
  beforeEach(() => {
    getMembers.mockReset();
    getRoles.mockReset();
  });

  it("is true while initialize runs and false after it succeeds", async () => {
    getMembers.mockResolvedValue([]);
    getRoles.mockResolvedValue([]);
    const vm = new FarmMembersViewModel(1);
    const done = vm.initialize();
    expect(vm.isLoading).toBe(true);
    await done;
    expect(vm.isLoading).toBe(false);
    expect(vm.errorMessage).toBeNull();
  });

  it("is false after initialize fails, with the error shown", async () => {
    getMembers.mockRejectedValue(new Error("boom"));
    getRoles.mockResolvedValue([]);
    const vm = new FarmMembersViewModel(1);
    await vm.initialize();
    expect(vm.isLoading).toBe(false);
    expect(vm.errorMessage).toBeTruthy();
  });
});
