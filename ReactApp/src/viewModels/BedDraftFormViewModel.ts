import { makeAutoObservable } from "mobx";
import type { BedDraft } from "../garden/drawing";
import { formatLength, parseLength, type UnitSystem } from "../garden/units";

/** `Bed #N`, where N is one above the highest `Bed #<number>` among the existing names (1 if none). */
export const defaultBedName = (existingNames: readonly string[]): string => {
  let max = 0;
  for (const name of existingNames) {
    const m = /^Bed #(\d+)$/.exec(name.trim());
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `Bed #${max + 1}`;
};

/** Form state for naming a freshly drawn bed. Sizes are typed in the active unit (a circle has only a diameter). */
export class BedDraftFormViewModel {
  name = "";
  sunlightHours = "6";
  width: string;
  length: string;
  submitted = false;
  readonly unitSystem: UnitSystem;
  /** A circle has one size field, the diameter, held in `width`. */
  readonly isCircle: boolean;
  /** A polygon is sized by its corners, so it has no size fields. */
  readonly isPolygon: boolean;

  constructor(draft: BedDraft, unitSystem: UnitSystem, existingBedNames: readonly string[] = []) {
    this.name = defaultBedName(existingBedNames);
    this.unitSystem = unitSystem;
    this.isCircle = draft.shape.kind === "circle";
    this.isPolygon = draft.shape.kind === "polygon";
    this.width =
      draft.shape.kind === "rectangle"
        ? formatLength(draft.shape.width, unitSystem)
        : draft.shape.kind === "circle"
          ? formatLength(draft.shape.radius * 2, unitSystem)
          : "";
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
    if (this.widthMetres !== null) return null;
    return this.isCircle ? "Enter a diameter, like 4' or 1.2 m." : "Enter a width, like 4' 6\" or 1.35 m.";
  }

  get lengthError() {
    return this.lengthMetres === null ? "Enter a length, like 8' or 2.4 m." : null;
  }

  get isValid() {
    return !this.nameError && !this.sunlightError && (this.isPolygon || (!this.widthError && (this.isCircle || !this.lengthError)));
  }

  /** Marks the form as submitted (so errors show) and returns the values when valid. */
  submit(): { name: string; sunlightHours: number; width: number; length: number } | null {
    this.submitted = true;
    if (!this.isValid) return null;
    return {
      name: this.name.trim(),
      sunlightHours: this.sunlightValue!,
      width: this.isPolygon ? 0 : this.widthMetres!,
      length: this.isPolygon ? 0 : this.isCircle ? this.widthMetres! : this.lengthMetres!,
    };
  }
}
