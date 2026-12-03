import { makeAutoObservable } from "mobx";
import type { BedDraft } from "../garden/drawing";
import { formatLength, parseLength, type UnitSystem } from "../garden/units";

/** Form state for naming a freshly drawn rectangle. Width and length are typed in the active unit. */
export class BedDraftFormViewModel {
  name = "";
  sunlightHours = "6";
  width: string;
  length: string;
  submitted = false;
  readonly unitSystem: UnitSystem;

  constructor(draft: BedDraft, unitSystem: UnitSystem) {
    this.unitSystem = unitSystem;
    this.width = draft.shape.kind === "rectangle" ? formatLength(draft.shape.width, unitSystem) : "";
    this.length = draft.shape.kind === "rectangle" ? formatLength(draft.shape.length, unitSystem) : "";
    makeAutoObservable(this, {}, { autoBind: true });
  }

  setName(v: string) {
    this.name = v;
  }
  setSunlightHours(v: string) {
    this.sunlightHours = v;
  }
  setWidth(v: string) {
    this.width = v;
  }
  setLength(v: string) {
    this.length = v;
  }

  get nameError() {
    return this.name.trim() === "" ? "Name is required." : null;
  }

  get sunlightValue(): number | null {
    const text = this.sunlightHours.trim();
    const n = text === "" ? NaN : Number(text);
    return Number.isFinite(n) && n >= 0 && n <= 24 ? n : null;
  }

  get sunlightError() {
    return this.sunlightValue === null ? "Enter hours between 0 and 24." : null;
  }

  get widthMetres(): number | null {
    const m = parseLength(this.width, this.unitSystem);
    return m !== null && m > 0 ? m : null;
  }

  get lengthMetres(): number | null {
    const m = parseLength(this.length, this.unitSystem);
    return m !== null && m > 0 ? m : null;
  }

  get widthError() {
    return this.widthMetres === null ? "Enter a width, like 4' 6\" or 1.35 m." : null;
  }

  get lengthError() {
    return this.lengthMetres === null ? "Enter a length, like 8' or 2.4 m." : null;
  }

  get isValid() {
    return !this.nameError && !this.sunlightError && !this.widthError && !this.lengthError;
  }

  /** Marks the form as submitted (so errors show) and returns the values when valid. */
  submit(): { name: string; sunlightHours: number; width: number; length: number } | null {
    this.submitted = true;
    if (!this.isValid) return null;
    return {
      name: this.name.trim(),
      sunlightHours: this.sunlightValue!,
      width: this.widthMetres!,
      length: this.lengthMetres!,
    };
  }
}
