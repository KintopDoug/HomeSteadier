/**
 * Undo/redo history for one garden (#85). Pure and immutable: every function returns a new `History`, so it can be
 * unit-tested without a view model, MobX or the network. The view model applies each entry to the API.
 *
 * An entry describes an action that was done. Undo applies its inverse; redo applies it again.
 */

/** Most steps kept; the oldest is dropped past this. */
export const MAX_HISTORY = 50;

export interface HistoryEntry<TBed, TState> {
  kind: "create" | "delete" | "edit";
  /** The bed the entry points at. Remapped when undoing a delete (or redoing a create) gives the bed a new id. */
  bedId: number;
  /** create / delete: the bed as it was. */
  bed?: TBed;
  /** edit: the bed's state before and after. */
  before?: TState;
  after?: TState;
}

export interface History<TBed, TState> {
  /** Oldest first; the last entry is the next to undo. */
  undo: HistoryEntry<TBed, TState>[];
  /** Oldest first; the last entry is the next to redo. */
  redo: HistoryEntry<TBed, TState>[];
}

export const emptyHistory = <TBed, TState>(): History<TBed, TState> => ({ undo: [], redo: [] });

export const canUndo = (h: History<unknown, unknown>) => h.undo.length > 0;
export const canRedo = (h: History<unknown, unknown>) => h.redo.length > 0;

/** A new user action: pushed on the undo stack, and the redo stack is cleared. */
export const record = <TBed, TState>(h: History<TBed, TState>, entry: HistoryEntry<TBed, TState>): History<TBed, TState> => ({
  undo: [...h.undo, entry].slice(-MAX_HISTORY),
  redo: [],
});

/** The entry undo would apply next, or null. */
export const peekUndo = <TBed, TState>(h: History<TBed, TState>) => h.undo.at(-1) ?? null;
export const peekRedo = <TBed, TState>(h: History<TBed, TState>) => h.redo.at(-1) ?? null;

/** The next undo was applied: it moves to the redo stack. `replacement` is the entry to keep (for example with a new id). */
export const undone = <TBed, TState>(h: History<TBed, TState>, replacement?: HistoryEntry<TBed, TState>): History<TBed, TState> => {
  const entry = h.undo.at(-1);
  if (!entry) return h;
  return { undo: h.undo.slice(0, -1), redo: [...h.redo, replacement ?? entry].slice(-MAX_HISTORY) };
};

/** The next redo was applied: it moves back to the undo stack, and the rest of the redo stack stays. */
export const redone = <TBed, TState>(h: History<TBed, TState>, replacement?: HistoryEntry<TBed, TState>): History<TBed, TState> => {
  const entry = h.redo.at(-1);
  if (!entry) return h;
  return { undo: [...h.undo, replacement ?? entry].slice(-MAX_HISTORY), redo: h.redo.slice(0, -1) };
};

/** The next undo could not be applied: it is dropped, and nothing moves to redo. */
export const skipUndo = <TBed, TState>(h: History<TBed, TState>): History<TBed, TState> => ({ ...h, undo: h.undo.slice(0, -1) });

/** The next redo could not be applied: it is dropped. */
export const skipRedo = <TBed, TState>(h: History<TBed, TState>): History<TBed, TState> => ({ ...h, redo: h.redo.slice(0, -1) });

const remapEntry = <TBed extends { id: number }, TState>(
  e: HistoryEntry<TBed, TState>,
  from: number,
  to: number,
): HistoryEntry<TBed, TState> =>
  e.bedId === from ? { ...e, bedId: to, bed: e.bed ? { ...e.bed, id: to } : e.bed } : e;

/** A bed was re-created under a new id: every entry that points at the old id now points at the new one. */
export const remapBedId = <TBed extends { id: number }, TState>(
  h: History<TBed, TState>,
  from: number,
  to: number,
): History<TBed, TState> =>
  from === to ? h : { undo: h.undo.map((e) => remapEntry(e, from, to)), redo: h.redo.map((e) => remapEntry(e, from, to)) };
