import { makeAutoObservable, runInAction } from "mobx";
import { CropApi } from "../api/CropApi";
import { getApiErrorMessage } from "../api/apiErrors";
import { toNumber } from "../garden/gardenGeometry";
import type { CropOption } from "../garden/planting";
import type { CropTypeResponse } from "../models/response/CropTypeResponse";

/** How long typing must pause before the search runs. */
export const CROP_SEARCH_DEBOUNCE_MS = 250;
/** Most crops listed at once. */
export const CROP_SEARCH_LIMIT = 10;

const toOption = (c: CropTypeResponse): CropOption => ({
  id: toNumber(c.id),
  name: c.name ?? "",
  spacingInches: c.spacingInches == null ? null : toNumber(c.spacingInches),
});

/**
 * The crop search box's state (#184): what was typed, the matching crops, and the debounced call that fetches them.
 * The page creates one with `useMemo` and calls `initialize()`; `dispose()` cancels a pending search.
 */
export class CropSearchViewModel {
  query = "";
  options: CropOption[] = [];
  isLoading = false;
  errorMessage: string | null = null;

  private timer: ReturnType<typeof setTimeout> | null = null;
  /** Bumped on every search so a slow, older response never replaces a newer one. */
  private requestId = 0;

  constructor() {
    makeAutoObservable(this, {}, { autoBind: true });
  }

  /** Loads the first page of crops, so the list is not empty before anything is typed. */
  async initialize() {
    await this.search("");
  }

  dispose() {
    this.cancelTimer();
    this.requestId++;
  }

  /** The user typed: the query changes now and the search runs once typing pauses. */
  setQuery(text: string) {
    this.query = text;
    this.cancelTimer();
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.search(this.query);
    }, CROP_SEARCH_DEBOUNCE_MS);
  }

  /** The box shows `text` because a crop was picked or cleared: no search needed, the list stays as it is. */
  showText(text: string) {
    this.query = text;
    this.cancelTimer();
  }

  private cancelTimer() {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }

  private async search(text: string) {
    const id = ++this.requestId;
    const search = text.trim();
    this.isLoading = true;
    this.errorMessage = null;
    try {
      const crops = await CropApi.searchAsync({ search: search || undefined, limit: CROP_SEARCH_LIMIT });
      runInAction(() => {
        if (id === this.requestId) this.options = crops.map(toOption);
      });
    } catch (error) {
      runInAction(() => {
        if (id === this.requestId) {
          this.options = [];
          this.errorMessage = getApiErrorMessage(error, "Unable to search crops. Please try again.");
        }
      });
    } finally {
      runInAction(() => {
        if (id === this.requestId) this.isLoading = false;
      });
    }
  }
}
