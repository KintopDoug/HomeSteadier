import { makeAutoObservable, runInAction } from "mobx";
import type { FarmMemberResponse } from "../models/response/FarmMemberResponse";
import type { FarmRoleTypeResponse } from "../models/response/FarmRoleTypeResponse";
import type { FarmResponse } from "../models/response/FarmResponse";
import { FarmApi } from "../api/FarmApi";
import { FarmRoleTypesApi } from "../api/FarmRoleTypesApi";
import { getApiErrorMessage } from "../api/apiErrors";
import { session } from "../stores/SessionStore";
import { loadFarms } from "../services/loadFarms";

/**
 * Members of one farm. The page creates a new instance whenever the active farm changes, so the
 * list, and the role/remove actions on it, always belong to the same farm.
 */
export class FarmMembersViewModel {
  readonly farmId: FarmResponse["id"];
  members: FarmMemberResponse[] = [];
  roleOptions: FarmRoleTypeResponse[] = [];
  isLoading = true;
  errorMessage: string | null = null;
  memberPendingRemoval: FarmMemberResponse | null = null;

  constructor(farmId: FarmResponse["id"]) {
    this.farmId = farmId;
    makeAutoObservable(this, {}, { autoBind: true });
  }

  async initialize() {
    this.isLoading = true;
    this.errorMessage = null;
    try {
      if (this.farmId === undefined) {
        return;
      }
      const [members, roleOptions] = await Promise.all([
        FarmApi.getMembersAsync(Number(this.farmId)),
        FarmRoleTypesApi.getAllAsync(),
      ]);
      runInAction(() => {
        this.members = members;
        this.roleOptions = roleOptions;
      });
    } catch (error) {
      runInAction(() => {
        this.errorMessage = getApiErrorMessage(error, "Unable to load farm members. Please try again.");
      });
    } finally {
      runInAction(() => {
        this.isLoading = false;
      });
    }
  }

  async changeRole(member: FarmMemberResponse, farmRoleTypeId: number) {
    if (this.farmId === undefined || member.userId === undefined || farmRoleTypeId === Number(member.farmRoleTypeId)) {
      return;
    }
    this.errorMessage = null;
    try {
      await FarmApi.updateMemberRoleAsync(Number(this.farmId), Number(member.userId), { farmRoleTypeId });
      await this.refreshAfterMembershipChange();
    } catch (error) {
      runInAction(() => {
        this.errorMessage = getApiErrorMessage(error, "Unable to change the role. Please try again.");
      });
    }
  }

  requestRemove(member: FarmMemberResponse) {
    this.memberPendingRemoval = member;
  }

  cancelRemove() {
    this.memberPendingRemoval = null;
  }

  async confirmRemove() {
    const member = this.memberPendingRemoval;
    this.memberPendingRemoval = null;
    if (member) {
      await this.remove(member);
    }
  }

  // Own membership may have changed (removed or demoted yourself), so refresh the session's
  // farms/active farm too; the member list is only reloaded if the farm is still ours to manage.
  private async refreshAfterMembershipChange() {
    let refreshFailed = false;
    try {
      await loadFarms();
    } catch {
      refreshFailed = true;
    }
    if (String(session.activeFarm?.id) === String(this.farmId) && session.activeFarm?.roleName === "Admin") {
      await this.initialize();
    }
    if (refreshFailed) {
      // Set after initialize(), which clears errorMessage as its first step.
      runInAction(() => {
        this.errorMessage = "The change was saved, but your farms could not be refreshed. Reload the page.";
      });
    }
  }

  async remove(member: FarmMemberResponse) {
    if (this.farmId === undefined || member.userId === undefined) {
      return;
    }
    this.errorMessage = null;
    try {
      await FarmApi.removeMemberAsync(Number(this.farmId), Number(member.userId));
      await this.refreshAfterMembershipChange();
    } catch (error) {
      runInAction(() => {
        this.errorMessage = getApiErrorMessage(error, "Unable to remove the member. Please try again.");
      });
    }
  }
}
