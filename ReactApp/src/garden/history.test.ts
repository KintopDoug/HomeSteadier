import { describe, expect, it } from "vitest";
import {
  MAX_HISTORY,
  canRedo,
  canUndo,
  emptyHistory,
  peekRedo,
  peekUndo,
  record,
  redone,
  remapBedId,
  remapPlantingId,
  skipRedo,
  skipUndo,
  undone,
  type HistoryEntry,
} from "./history";

type Bed = { id: number };
type State = { n: number };
type Entry = HistoryEntry<Bed, State>;

const edit = (bedId: number, before: number, after: number): Entry => ({ kind: "edit", bedId, before: { n: before }, after: { n: after } });
const create = (id: number): Entry => ({ kind: "create", bedId: id, bed: { id } });

describe("history", () => {
  it("starts empty", () => {
    const h = emptyHistory<Bed, State>();
    expect(canUndo(h)).toBe(false);
    expect(canRedo(h)).toBe(false);
    expect(peekUndo(h)).toBeNull();
    expect(undone(h)).toBe(h);
    expect(redone(h)).toBe(h);
  });

  it("records, undoes and redoes in order", () => {
    let h = record(record(emptyHistory<Bed, State>(), edit(1, 0, 1)), edit(1, 1, 2));
    expect(peekUndo(h)).toEqual(edit(1, 1, 2));
    h = undone(h);
    expect(peekRedo(h)).toEqual(edit(1, 1, 2));
    expect(peekUndo(h)).toEqual(edit(1, 0, 1));
    h = redone(h);
    expect(h.undo).toHaveLength(2);
    expect(canRedo(h)).toBe(false);
  });

  it("clears the redo stack on a new action", () => {
    let h = record(emptyHistory<Bed, State>(), edit(1, 0, 1));
    h = undone(h);
    expect(canRedo(h)).toBe(true);
    h = record(h, edit(1, 0, 5));
    expect(canRedo(h)).toBe(false);
  });

  it("keeps at most 50 steps, dropping the oldest", () => {
    let h = emptyHistory<Bed, State>();
    for (let i = 0; i < MAX_HISTORY + 10; i++) h = record(h, edit(1, i, i + 1));
    expect(h.undo).toHaveLength(MAX_HISTORY);
    expect(h.undo[0].before).toEqual({ n: 10 });
    expect(peekUndo(h)?.after).toEqual({ n: MAX_HISTORY + 10 });
  });

  it("does not change the input", () => {
    const h = record(emptyHistory<Bed, State>(), edit(1, 0, 1));
    undone(h);
    expect(h.undo).toHaveLength(1);
    expect(h.redo).toHaveLength(0);
  });

  it("skips a step without moving it to the other stack", () => {
    const h = record(record(emptyHistory<Bed, State>(), edit(1, 0, 1)), edit(2, 0, 1));
    const s = skipUndo(h);
    expect(s.undo).toHaveLength(1);
    expect(s.redo).toHaveLength(0);
    const r = skipRedo(undone(h));
    expect(r.redo).toHaveLength(0);
    expect(r.undo).toHaveLength(1);
  });

  it("uses a replacement entry when asked", () => {
    const h = undone(record(emptyHistory<Bed, State>(), create(1)), create(9));
    expect(peekRedo(h)).toEqual(create(9));
  });

  it("remaps a bed id in both stacks, including the stored bed", () => {
    let h = record(record(emptyHistory<Bed, State>(), create(1)), edit(1, 0, 1));
    h = record(h, edit(2, 0, 1));
    h = undone(h);
    const m = remapBedId(h, 1, 7);
    expect(m.undo[0]).toEqual({ kind: "create", bedId: 7, bed: { id: 7 } });
    expect(m.undo[1]).toEqual(edit(7, 0, 1));
    expect(m.redo[0]).toEqual(edit(2, 0, 1));
    expect(h.undo[0].bedId).toBe(1);
    expect(remapBedId(h, 3, 3)).toBe(h);
  });

  describe("planting entries (#184)", () => {
    type Planting = { id: number; bedId: number; crop: string };
    type PEntry = HistoryEntry<Bed, State, Planting>;
    const p = (id: number, bedId = 1, crop = "Tomato"): Planting => ({ id, bedId, crop });
    const pCreate = (id: number, bedId = 1): PEntry => ({ kind: "plantingCreate", bedId, plantingId: id, planting: p(id, bedId) });
    const pDelete = (id: number, bedId = 1): PEntry => ({ kind: "plantingDelete", bedId, plantingId: id, planting: p(id, bedId) });
    const pEdit = (id: number, bedId = 1): PEntry => ({
      kind: "plantingEdit", bedId, plantingId: id, beforePlanting: p(id, bedId, "Tomato"), afterPlanting: p(id, bedId, "Basil"),
    });

    it("records, undoes and redoes planting steps like any other", () => {
      let h = emptyHistory<Bed, State, Planting>();
      h = record(h, pCreate(5));
      h = record(h, pEdit(5));
      h = record(h, pDelete(5));
      expect(peekUndo(h)?.kind).toBe("plantingDelete");
      h = undone(h);
      expect(peekRedo(h)?.kind).toBe("plantingDelete");
      h = undone(h);
      h = redone(h);
      expect(peekUndo(h)?.kind).toBe("plantingEdit");
      expect(h.undo).toHaveLength(2);
    });

    it("remaps a re-created planting's id in every entry that points at it, on both stacks", () => {
      let h = emptyHistory<Bed, State, Planting>();
      h = record(h, pCreate(5));
      h = record(h, pEdit(5));
      h = record(h, pEdit(6));
      h = record(h, pDelete(5));
      h = undone(h);
      h = remapPlantingId(h, 1, 5, 9);
      const all = [...h.undo, ...h.redo];
      expect(all.filter((e) => e.plantingId === 9)).toHaveLength(3);
      expect(all.find((e) => e.kind === "plantingEdit" && e.plantingId === 9)?.afterPlanting?.id).toBe(9);
      expect(all.find((e) => e.plantingId === 6)?.beforePlanting?.id).toBe(6);
      expect(all.some((e) => e.plantingId === 5)).toBe(false);
    });

    it("keys the remap by bed as well as planting id", () => {
      let h = emptyHistory<Bed, State, Planting>();
      h = record(h, pCreate(5, 1));
      h = record(h, pCreate(5, 2));
      h = remapPlantingId(h, 1, 5, 9);
      expect(h.undo.map((e) => e.plantingId)).toEqual([9, 5]);
    });

    it("moves planting entries to a bed's new id with it", () => {
      let h = emptyHistory<Bed, State, Planting>();
      h = record(h, pCreate(5, 1));
      h = remapBedId(h, 1, 4);
      expect(h.undo[0].bedId).toBe(4);
      expect(h.undo[0].planting?.bedId).toBe(4);
    });
  });
});
