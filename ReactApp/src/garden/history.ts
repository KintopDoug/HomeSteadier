/**
 * Undo/redo history for one garden (#85). Pure and immutable: every function returns a new `History`, so it can be
 * unit-tested without a view model, MobX or the network. The view model applies each entry to the API.
 *
 * An entry describes an action that was done. Undo applies its inverse; redo applies it again.
 */

/** Most steps kept; the oldest is dropped past this. */
export const MAX_HISTORY = 50;

export interface HistoryEntry<TBed, TState, TPlanting = never> {
  kind: "create" | "paste" | "delete" | "edit" | "plantingCreate" | "plantingDelete" | "plantingEdit";
  /** The bed the entry points at. Remapped when undoing a delete (or redoing a create) gives the bed a new id. */
  bedId: number;
  /** create / paste / delete: the bed as it was. A paste (#194) carries its plantings, so redo re-creates both. */
  bed?: TBed;
  /** edit: the bed's state before and after. */
  before?: TState;
  after?: TState;
  /** Planting entries (#184): the planting the entry points at, keyed by bed + planting id. Remapped when it is re-created under a new id. */
  plantingId?: number;
  /** plantingCreate / plantingDelete: the planting as it was. */
  planting?: TPlanting;
  /** plantingEdit: the planting before and after. */
  beforePlanting?: TPlanting;
  afterPlanting?: TPlanting;
}

export interface History<TBed, TState, TPlanting = never> {
  /** Oldest first; the last entry is the next to undo. */
  undo: HistoryEntry<TBed, TState, TPlanting>[];
  /** Oldest first; the last entry is the next to redo. */
  redo: HistoryEntry<TBed, TState, TPlanting>[];
}

export const emptyHistory = <TBed, TState, TPlanting = never>(): History<TBed, TState, TPlanting> => ({ undo: [], redo: [] });

export const canUndo = (h: History<unknown, unknown, unknown>) => h.undo.length > 0;
export const canRedo = (h: History<unknown, unknown, unknown>) => h.redo.length > 0;

/** A new user action: pushed on the undo stack, and the redo stack is cleared. */
export const record = <TBed, TState, TPlanting = never>(h: History<TBed, TState, TPlanting>, entry: HistoryEntry<TBed, TState, TPlanting>): History<TBed, TState, TPlanting> => ({
  undo: [...h.undo, entry].slice(-MAX_HISTORY),
  redo: [],
});

/** The entry undo would apply next, or null. */
export const peekUndo = <TBed, TState, TPlanting = never>(h: History<TBed, TState, TPlanting>) => h.undo.at(-1) ?? null;
export const peekRedo = <TBed, TState, TPlanting = never>(h: History<TBed, TState, TPlanting>) => h.redo.at(-1) ?? null;

/** The next undo was applied: it moves to the redo stack. `replacement` is the entry to keep (for example with a new id). */
export const undone = <TBed, TState, TPlanting = never>(h: History<TBed, TState, TPlanting>, replacement?: HistoryEntry<TBed, TState, TPlanting>): History<TBed, TState, TPlanting> => {
  const entry = h.undo.at(-1);
  if (!entry) return h;
  return { undo: h.undo.slice(0, -1), redo: [...h.redo, replacement ?? entry].slice(-MAX_HISTORY) };
};

/** The next redo was applied: it moves back to the undo stack, and the rest of the redo stack stays. */
export const redone = <TBed, TState, TPlanting = never>(h: History<TBed, TState, TPlanting>, replacement?: HistoryEntry<TBed, TState, TPlanting>): History<TBed, TState, TPlanting> => {
  const entry = h.redo.at(-1);
  if (!entry) return h;
  return { undo: [...h.undo, replacement ?? entry].slice(-MAX_HISTORY), redo: h.redo.slice(0, -1) };
};

/** The next undo could not be applied: it is dropped, and nothing moves to redo. */
export const skipUndo = <TBed, TState, TPlanting = never>(h: History<TBed, TState, TPlanting>): History<TBed, TState, TPlanting> => ({ ...h, undo: h.undo.slice(0, -1) });

/** The next redo could not be applied: it is dropped. */
export const skipRedo = <TBed, TState, TPlanting = never>(h: History<TBed, TState, TPlanting>): History<TBed, TState, TPlanting> => ({ ...h, redo: h.redo.slice(0, -1) });

/** What the history needs to know about a planting: its id and the bed it is in. */
export interface PlantingRef {
  id: number;
  bedId: number;
}

const remapEntry = <TBed extends { id: number }, TState, TPlanting extends PlantingRef = never>(
  e: HistoryEntry<TBed, TState, TPlanting>,
  from: number,
  to: number,
): HistoryEntry<TBed, TState, TPlanting> => {
  if (e.bedId !== from) return e;
  const rebed = (p: TPlanting | undefined) => (p ? { ...p, bedId: to } : p);
  return { ...e, bedId: to, bed: e.bed ? { ...e.bed, id: to } : e.bed, planting: rebed(e.planting), beforePlanting: rebed(e.beforePlanting), afterPlanting: rebed(e.afterPlanting) };
};

/** A bed was re-created under a new id: every entry that points at the old id now points at the new one. */
export const remapBedId = <TBed extends { id: number }, TState, TPlanting extends PlantingRef = never>(
  h: History<TBed, TState, TPlanting>,
  from: number,
  to: number,
): History<TBed, TState, TPlanting> =>
  from === to ? h : { undo: h.undo.map((e) => remapEntry(e, from, to)), redo: h.redo.map((e) => remapEntry(e, from, to)) };

const remapPlantingEntry = <TBed, TState, TPlanting extends PlantingRef>(
  e: HistoryEntry<TBed, TState, TPlanting>,
  bedId: number,
  from: number,
  to: number,
): HistoryEntry<TBed, TState, TPlanting> => {
  if (e.bedId !== bedId || e.plantingId !== from) return e;
  const reid = (p: TPlanting | undefined) => (p ? { ...p, id: to } : p);
  return { ...e, plantingId: to, planting: reid(e.planting), beforePlanting: reid(e.beforePlanting), afterPlanting: reid(e.afterPlanting) };
};

/** A planting was re-created under a new id: every entry for that bed + planting now points at the new id. */
export const remapPlantingId = <TBed, TState, TPlanting extends PlantingRef>(
  h: History<TBed, TState, TPlanting>,
  bedId: number,
  from: number,
  to: number,
): History<TBed, TState, TPlanting> =>
  from === to
    ? h
    : { undo: h.undo.map((e) => remapPlantingEntry(e, bedId, from, to)), redo: h.redo.map((e) => remapPlantingEntry(e, bedId, from, to)) };
