import { makeAutoObservable } from "mobx";

/** How long a load must run before the spinner appears, so fast loads don't flash one. */
export const LOADING_SPINNER_DELAY_MS = 200;

export class LoadingSpinnerViewModel {
  isVisible = false;
  private timer: ReturnType<typeof setTimeout> | null = null;

  private readonly delayMs: number;

  constructor(delayMs: number = LOADING_SPINNER_DELAY_MS) {
    this.delayMs = delayMs;
    makeAutoObservable<LoadingSpinnerViewModel, "timer" | "delayMs">(
      this,
      { timer: false, delayMs: false },
      { autoBind: true },
    );
  }

  start() {
    this.stop();
    this.timer = setTimeout(this.show, this.delayMs);
  }

  stop() {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private show() {
    this.timer = null;
    this.isVisible = true;
  }
}
