import { makeAutoObservable, runInAction } from "mobx";
import { UsersApi } from "../api/UsersApi";
import { getApiErrorMessage } from "../api/apiErrors";
import { session } from "../stores/SessionStore";
import type { UnitSystem } from "../garden/units";

/**
 * Changes the signed-in user's unit system: the session updates at once and the save happens in the
 * background. Saves run one at a time, so the server ends up with the last choice. If that last
 * save fails, the session goes back to what the server last accepted.
 */
export class UnitSystemViewModel {
  errorMessage: string | null = null;

  private saved: UnitSystem = "imperial";
  private pending = 0;
  private latest = 0;
  private queue: Promise<void> = Promise.resolve();

  constructor() {
    makeAutoObservable(this, {}, { autoBind: true });
  }

  select(unitSystem: UnitSystem): Promise<void> {
    const current = session.unitSystem;
    if (unitSystem === current) return this.queue;

    if (this.pending === 0) this.saved = current;
    this.pending += 1;
    this.latest += 1;
    const request = this.latest;
    const userId = session.user?.id;
    this.errorMessage = null;
    session.setUnitSystem(unitSystem);

    this.queue = this.queue.then(async () => {
      try {
        await UsersApi.updateUnitSystemAsync({ unitSystem });
        runInAction(() => {
          this.saved = unitSystem;
        });
      } catch (error) {
        runInAction(() => {
          // A newer choice is still to be saved, or someone else has signed in: leave it alone.
          if (request !== this.latest || session.user?.id !== userId) return;
          session.setUnitSystem(this.saved);
          this.errorMessage = getApiErrorMessage(error, "Unable to save your unit preference. Please try again.");
        });
      } finally {
        runInAction(() => {
          this.pending -= 1;
        });
      }
    });
    return this.queue;
  }
}
