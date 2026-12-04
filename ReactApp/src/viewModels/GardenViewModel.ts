import { makeAutoObservable, runInAction } from "mobx";
import { GardenApi } from "../api/GardenApi";
import { getApiErrorMessage } from "../api/apiErrors";
import type { GardenBedRequest } from "../models/request/GardenBedRequest";
import type { GardenBedResponse } from "../models/response/GardenBedResponse";
import type { GardenResponse } from "../models/response/GardenResponse";
import {
  bedBounds,
  bedsOverlap,
  fitBounds,
  normalizeDegrees,
  topExtent,
  panBy,
  toNumber,
  unionBounds,
  zoomAt,
  ZOOM_STEP,
  type BedPlacement,
  type BedShape,
  type Point,
  screenToWorld,
  type Viewport,
} from "../garden/gardenGeometry";
import { DRAW_TOOLS, type BedDraft, type ToolId } from "../garden/drawing";
import { snapStepMetres, snapToStep, type UnitSystem } from "../garden/units";
import { session } from "../stores/SessionStore";

export interface GardenBed {
  id: number;
  name: string;
  sunlightHours: number;
  placement: BedPlacement;
}

/** One committed move or rotation, kept so that undo (#85) can reverse it. */
export interface BedChange {
  bedId: number;
  before: BedPlacement;
  after: BedPlacement;
}

export type BedSaveStatus = "idle" | "saving" | "saved" | "error";

/** Rotation snaps to this many degrees unless Shift is held. */
export const ROTATION_STEP_DEG = 15;
/** Distance (px) from the top of a bed to its rotation handle. */
export const ROTATION_HANDLE_OFFSET_PX = 28;

// Plain-object copy (MobX proxies cannot be structuredClone'd).
const cloneShape = (shape: BedShape): BedShape =>
  shape.kind === "polygon"
    ? { kind: "polygon", vertices: shape.vertices.map((v) => ({ x: v.x, y: v.y })) }
    : { ...shape };

const clonePlacement = (p: BedPlacement): BedPlacement => ({
  shape: cloneShape(p.shape),
  position: { ...p.position },
  rotationDeg: p.rotationDeg,
});

const samePlacement = (a: BedPlacement, b: BedPlacement) =>
  Math.abs(a.position.x - b.position.x) < 1e-9 &&
  Math.abs(a.position.y - b.position.y) < 1e-9 &&
  Math.abs(a.rotationDeg - b.rotationDeg) < 1e-9;

const toGeometry = (shape: BedShape): GardenBedRequest["geometry"] => {
  switch (shape.kind) {
    case "rectangle":
      return { width: shape.width, length: shape.length };
    case "circle":
      return { radius: shape.radius };
    case "polygon":
      return { vertices: shape.vertices.map((v) => ({ x: v.x, y: v.y })) };
  }
};

type Interaction =
  | { kind: "move"; bedId: number; pointerId: number; grab: Point; before: BedPlacement }
  | { kind: "rotate"; bedId: number; pointerId: number; before: BedPlacement };

const toShape = (bed: GardenBedResponse): BedShape | null => {
  const g = bed.geometry;
  switch (bed.shapeType) {
    case "rectangle":
      return { kind: "rectangle", width: toNumber(g?.width), length: toNumber(g?.length) };
    case "circle":
      return { kind: "circle", radius: toNumber(g?.radius) };
    case "polygon":
      return { kind: "polygon", vertices: (g?.vertices ?? []).map((v) => ({ x: toNumber(v.x), y: toNumber(v.y) })) };
    default:
      return null;
  }
};

export const toGardenBed = (bed: GardenBedResponse): GardenBed | null => {
  const shape = toShape(bed);
  if (!shape) return null;
  return {
    id: toNumber(bed.id),
    name: bed.name ?? "",
    sunlightHours: toNumber(bed.sunlightHours),
    placement: {
      shape,
      position: { x: toNumber(bed.positionX), y: toNumber(bed.positionY) },
      rotationDeg: toNumber(bed.rotationDeg),
    },
  };
};

/** Arrow keys and the nudge each one makes, in snap steps. */
const ARROWS: Record<string, [-1 | 0 | 1, -1 | 0 | 1]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/**
 * A key press as the view model sees it. The page reads the DOM event and works out `editing` (focus is in a
 * text field) and `typing` (focus is in a field or a button); the view model never touches DOM types.
 */
export type KeyInput = {
  key: string;
  code: string;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  editing: boolean;
  typing: boolean;
};

/** Wheel deltas in "line" mode (some mice) are scaled up to roughly pixel size. */
const LINE_HEIGHT_PX = 16;

/**
 * The farm's garden and its beds, plus the canvas viewport (zoom/pan) and selection. The page
 * creates one per active farm and calls initialize().
 */
export class GardenViewModel {
  readonly farmId: number | undefined;
  garden: GardenResponse | null = null;
  beds: GardenBed[] = [];
  isLoading = true;
  errorMessage: string | null = null;
  selectedBedId: number | null = null;

  viewport: Viewport = { scale: 100, offsetX: 0, offsetY: 0 };
  width = 0;
  height = 0;
  isSpaceDown = false;
  isPanning = false;

  /** Active tool. Drawing tools turn a drag into a `BedDraft` (see garden/drawing.ts). */
  tool: ToolId = "select";
  /** The drag in progress, in world metres. */
  drawing: { start: Point; end: Point } | null = null;
  /** A finished drawing waiting for a name in the panel. */
  pending: BedDraft | null = null;
  isSaving = false;
  saveError: string | null = null;

  /** State of saving a moved or rotated bed (separate from `isSaving`, which is for new beds). */
  bedSaveStatus: BedSaveStatus = "idle";
  bedSaveError: string | null = null;
  /** Every committed move/rotation, oldest first. Undo (#85) reads this. */
  changes: BedChange[] = [];

  private interaction: Interaction | null = null;
  private lastSaved = new Map<number, BedPlacement>();
  private inFlight = new Set<number>();
  private dirty = new Set<number>();
  private unsaved = new Map<number, BedPlacement>();
  private hasFitted = false;
  private pointers = new Map<number, Point>();
  private pinch: { distance: number; center: Point } | null = null;
  private panPointerId: number | null = null;
  private drawPointerId: number | null = null;

  constructor(farmId: string | number | undefined) {
    this.farmId = farmId === undefined ? undefined : Number(farmId);
    makeAutoObservable(this, {}, { autoBind: true });
  }

  get selectedBed() {
    return this.beds.find((b) => b.id === this.selectedBedId) ?? null;
  }

  get isEmpty() {
    return !this.isLoading && !this.errorMessage && this.beds.length === 0;
  }

  async initialize() {
    this.isLoading = true;
    this.errorMessage = null;
    try {
      if (this.farmId === undefined || Number.isNaN(this.farmId)) {
        runInAction(() => {
          this.errorMessage = "Select a farm to see its garden.";
        });
        return;
      }
      const garden = await GardenApi.getForFarmAsync(this.farmId);
      const beds = await GardenApi.getBedsAsync(toNumber(garden.id));
      runInAction(() => {
        this.garden = garden;
        this.beds = beds.map(toGardenBed).filter((b): b is GardenBed => b !== null);
        this.lastSaved = new Map(this.beds.map((b) => [b.id, clonePlacement(b.placement)]));
      });
    } catch (error) {
      runInAction(() => {
        this.errorMessage = getApiErrorMessage(error, "Unable to load the garden. Please try again.");
      });
    } finally {
      runInAction(() => {
        this.isLoading = false;
        this.fitOnce();
      });
    }
  }

  // ---- selection ----
  selectBed(id: number | null) {
    this.selectedBedId = id;
  }

  /** Ids of beds that share area with another bed. Overlap is a warning only; nothing blocks it. */
  get overlappingBedIds(): Set<number> {
    const ids = new Set<number>();
    for (let i = 0; i < this.beds.length; i++) {
      for (let j = i + 1; j < this.beds.length; j++) {
        if (bedsOverlap(this.beds[i].placement, this.beds[j].placement)) {
          ids.add(this.beds[i].id);
          ids.add(this.beds[j].id);
        }
      }
    }
    return ids;
  }

  /** The other beds the selected bed overlaps. */
  get selectedOverlaps(): GardenBed[] {
    const bed = this.selectedBed;
    if (!bed) return [];
    return this.beds.filter((o) => o.id !== bed.id && bedsOverlap(bed.placement, o.placement));
  }

  get isBedInteracting() {
    return this.interaction !== null;
  }

  /** Screen-independent rotation handle anchor: the world point at the top-centre of the selected bed, plus its direction. */
  get rotationHandle(): { anchor: Point; direction: Point } | null {
    const bed = this.selectedBed;
    if (!bed) return null;
    const { position, rotationDeg, shape } = bed.placement;
    const rad = (rotationDeg * Math.PI) / 180;
    const direction = { x: Math.sin(rad), y: -Math.cos(rad) };
    const top = topExtent(shape);
    return { anchor: { x: position.x + direction.x * top, y: position.y + direction.y * top }, direction };
  }

  // ---- moving, rotating, nudging ----
  /** Pointer down on a bed with the select tool: selects it and starts a move. */
  beginMove(bedId: number, pointerId: number, pointerType: string, button: number, pos: Point) {
    const bed = this.beds.find((b) => b.id === bedId);
    if (!bed || this.tool !== "select" || this.pending || this.isSpaceDown || button !== 0) return;
    if (pointerType === "touch" && this.pointers.size > 0) return;
    this.selectedBedId = bedId;
    this.interaction = {
      kind: "move",
      bedId,
      pointerId,
      grab: this.grabOffset(bed, pos),
      before: clonePlacement(bed.placement),
    };
  }

  private grabOffset(bed: GardenBed, pos: Point): Point {
    const world = screenToWorld(pos, this.viewport);
    return { x: world.x - bed.placement.position.x, y: world.y - bed.placement.position.y };
  }

  /** Pointer down on the rotation handle of the selected bed. */
  beginRotate(pointerId: number, button: number) {
    const bed = this.selectedBed;
    if (!bed || button !== 0 || this.tool !== "select" || this.pending || this.interaction) return;
    this.interaction = { kind: "rotate", bedId: bed.id, pointerId, before: clonePlacement(bed.placement) };
  }

  private updateInteraction(pos: Point, shift: boolean) {
    const it = this.interaction;
    const bed = it && this.beds.find((b) => b.id === it.bedId);
    if (!it || !bed) return;
    const world = screenToWorld(pos, this.viewport);
    if (it.kind === "move") {
      bed.placement.position = {
        x: snapToStep(world.x - it.grab.x, this.unitSystem),
        y: snapToStep(world.y - it.grab.y, this.unitSystem),
      };
    } else {
      const { position } = bed.placement;
      const deg = (Math.atan2(world.y - position.y, world.x - position.x) * 180) / Math.PI + 90;
      const snapped = shift ? deg : Math.round(deg / ROTATION_STEP_DEG) * ROTATION_STEP_DEG;
      bed.placement.rotationDeg = normalizeDegrees(snapped);
    }
  }

  /** Ends the move/rotation: saves if it changed anything, otherwise just drops it. */
  private finishInteraction(cancelled: boolean) {
    const it = this.interaction;
    this.interaction = null;
    const bed = it && this.beds.find((b) => b.id === it.bedId);
    if (!it || !bed) return;
    if (cancelled || samePlacement(it.before, bed.placement)) {
      bed.placement = clonePlacement(it.before);
      return;
    }
    void this.commitChange(bed, it.before);
  }

  /** Arrow keys: moves the selected bed one snap step. Returns true when the key was used. */
  nudge(dx: -1 | 0 | 1, dy: -1 | 0 | 1): boolean {
    const bed = this.selectedBed;
    if (!bed || this.tool !== "select" || this.pending || this.interaction) return false;
    const step = snapStepMetres(this.unitSystem);
    const before = clonePlacement(bed.placement);
    bed.placement.position = {
      x: snapToStep(bed.placement.position.x + dx * step, this.unitSystem),
      y: snapToStep(bed.placement.position.y + dy * step, this.unitSystem),
    };
    void this.commitChange(bed, before);
    return true;
  }

  private async commitChange(bed: GardenBed, before: BedPlacement) {
    // Changes made while a save is in flight share one undo record, from the first `before`.
    if (!this.unsaved.has(bed.id)) this.unsaved.set(bed.id, before);
    await this.persistBed(bed.id);
  }

  /**
   * Saves a bed's current placement. A change made while a save is in flight is sent right after
   * it. On failure the bed returns to its last saved placement.
   */
  private async persistBed(bedId: number) {
    const gardenId = this.garden?.id;
    if (gardenId === undefined) return;
    if (this.inFlight.has(bedId)) {
      this.dirty.add(bedId);
      return;
    }
    this.inFlight.add(bedId);
    this.bedSaveStatus = "saving";
    this.bedSaveError = null;
    try {
      do {
        this.dirty.delete(bedId);
        const bed = this.beds.find((b) => b.id === bedId);
        if (!bed) return;
        const sent = clonePlacement(bed.placement);
        const request: GardenBedRequest = {
          name: bed.name,
          shapeType: sent.shape.kind,
          geometry: toGeometry(sent.shape),
          sunlightHours: bed.sunlightHours,
          positionX: sent.position.x,
          positionY: sent.position.y,
          rotationDeg: sent.rotationDeg,
        };
        try {
          await GardenApi.updateBedAsync(toNumber(gardenId), bedId, request);
        } catch (error) {
          runInAction(() => {
            this.dirty.delete(bedId);
            if (this.interaction?.bedId === bedId) this.interaction = null;
            const current = this.beds.find((b) => b.id === bedId);
            const saved = this.lastSaved.get(bedId);
            if (current && saved) current.placement = clonePlacement(saved);
            this.unsaved.delete(bedId);
            this.bedSaveStatus = "error";
            this.bedSaveError = getApiErrorMessage(error, "Unable to save the bed. It was returned to its last saved position.");
          });
          return;
        }
        runInAction(() => this.lastSaved.set(bedId, sent));
      } while (this.dirty.has(bedId));
      runInAction(() => {
        const before = this.unsaved.get(bedId);
        const after = this.lastSaved.get(bedId);
        this.unsaved.delete(bedId);
        if (before && after) this.changes.push({ bedId, before, after: clonePlacement(after) });
        this.bedSaveStatus = "saved";
      });
    } finally {
      runInAction(() => this.inFlight.delete(bedId));
    }
  }

  // ---- tools & drawing ----
  get unitSystem(): UnitSystem {
    return session.unitSystem;
  }

  /** The draft for the drag in progress (null while the drag is under one snap step). */
  get liveDraft(): BedDraft | null {
    if (!this.drawing || this.tool === "select") return null;
    return DRAW_TOOLS[this.tool].fromDrag(this.drawing.start, this.drawing.end, this.unitSystem);
  }

  setTool(tool: ToolId) {
    this.cancelDrawing();
    this.tool = tool;
  }

  cancelDrawing() {
    this.drawing = null;
    this.drawPointerId = null;
    this.pending = null;
    this.saveError = null;
  }

  /** Esc: abandons a drag in progress, or an unsaved draft. */
  escape() {
    if (this.interaction) {
      this.finishInteraction(true);
      return;
    }
    if (this.isSaving) return;
    this.cancelDrawing();
  }

  /**
   * Save the pending draft as a bed. Resolves true when the bed was created. For a circle,
   * `width` is the diameter and `length` is ignored.
   */
  async saveBed(name: string, sunlightHours: number, width: number, length: number): Promise<boolean> {
    const draft = this.pending;
    const gardenId = this.garden?.id;
    if (!draft || draft.shape.kind === "polygon" || gardenId === undefined || this.isSaving) return false;
    const request: GardenBedRequest = {
      name: name.trim(),
      shapeType: draft.shape.kind,
      geometry: draft.shape.kind === "circle" ? { radius: width / 2 } : { width, length },
      sunlightHours,
      positionX: draft.position.x,
      positionY: draft.position.y,
      rotationDeg: 0,
    };
    this.isSaving = true;
    this.saveError = null;
    try {
      const created = await GardenApi.createBedAsync(toNumber(gardenId), request);
      runInAction(() => {
        const bed = toGardenBed(created);
        if (bed) {
          this.beds.push(bed);
          this.selectedBedId = bed.id;
        }
        if (this.pending === draft) this.pending = null;
      });
      return true;
    } catch (error) {
      runInAction(() => {
        this.saveError = getApiErrorMessage(error, "Unable to save the bed. Please try again.");
      });
      return false;
    } finally {
      runInAction(() => {
        this.isSaving = false;
      });
    }
  }

  // ---- viewport ----
  setSize(width: number, height: number) {
    const first = this.width === 0 && this.height === 0;
    this.width = width;
    this.height = height;
    if (first) {
      this.viewport = { scale: this.viewport.scale, offsetX: width / 2, offsetY: height / 2 };
    }
    this.fitOnce();
  }

  private fitOnce() {
    if (this.hasFitted || this.isLoading || this.width === 0 || this.height === 0) return;
    this.hasFitted = true;
    this.fitGarden();
  }

  private get center(): Point {
    return { x: this.width / 2, y: this.height / 2 };
  }

  get canZoomToBed() {
    return this.selectedBed !== null;
  }

  zoomIn() {
    this.viewport = zoomAt(this.viewport, ZOOM_STEP, this.center);
  }

  zoomOut() {
    this.viewport = zoomAt(this.viewport, 1 / ZOOM_STEP, this.center);
  }

  zoomBy(factor: number, anchor: Point) {
    this.viewport = zoomAt(this.viewport, factor, anchor);
  }

  fitGarden() {
    const bounds = unionBounds(this.beds.map((b) => bedBounds(b.placement)));
    if (!bounds) {
      // Nothing to frame: show a 10 m wide area centred on the origin.
      this.viewport = fitBounds({ minX: -5, minY: -5, maxX: 5, maxY: 5 }, this.width, this.height);
      return;
    }
    this.viewport = fitBounds(bounds, this.width, this.height);
  }

  zoomToBed() {
    const bed = this.selectedBed;
    if (!bed) return;
    this.viewport = fitBounds(bedBounds(bed.placement), this.width, this.height);
  }

  /** Wheel/trackpad: ctrl+wheel (also what browsers send for trackpad pinch) zooms; plain wheel zooms too. */
  wheel(deltaY: number, deltaMode: number, anchor: Point) {
    const px = deltaMode === 1 ? deltaY * LINE_HEIGHT_PX : deltaY;
    this.zoomBy(Math.exp(-px * 0.0015), anchor);
  }

  setSpaceDown(down: boolean) {
    this.isSpaceDown = down;
  }

  /**
   * Key-down policy for the canvas. Returns true when the key was used, so the page prevents the browser's default
   * action. Escape cancels but is not "used" (the default is left alone), as before.
   */
  handleKey(input: KeyInput): boolean {
    if (input.key === "Escape") this.escape();
    const arrow = ARROWS[input.key];
    if (arrow && !input.altKey && !input.ctrlKey && !input.metaKey && !input.editing && this.nudge(arrow[0], arrow[1])) {
      return true;
    }
    if (input.code === "Space" && !input.typing) {
      this.setSpaceDown(true);
      return true;
    }
    return false;
  }

  /** Key-up policy: releasing Space ends a pan. */
  handleKeyUp(code: string) {
    if (code === "Space") this.setSpaceDown(false);
  }

  // ---- pointer gestures ----
  /** Returns true when the gesture is a pan/pinch the canvas has taken over (so callers capture the pointer). */
  pointerDown(id: number, pointerType: string, button: number, pos: Point): boolean {
    this.pointers.set(id, pos);
    if (pointerType === "touch") {
      if (this.pointers.size === 2) {
        if (this.drawing) this.cancelDrawing();
        if (this.interaction) this.finishInteraction(true);
        this.startPinch();
        return true;
      }
      return false;
    }
    if (this.interaction?.pointerId === id) return true;
    if (button === 1 || (button === 0 && this.isSpaceDown)) {
      this.panPointerId = id;
      this.isPanning = true;
      return true;
    }
    if (button === 0 && this.tool !== "select" && !this.pending && this.pointers.size === 1) {
      const world = screenToWorld(pos, this.viewport);
      this.drawing = { start: world, end: world };
      this.drawPointerId = id;
      return true;
    }
    return false;
  }

  pointerMove(id: number, pos: Point, shift = false) {
    const prev = this.pointers.get(id);
    if (!prev) return;
    this.pointers.set(id, pos);
    if (this.pinch && this.pointers.size >= 2) {
      const [a, b] = [...this.pointers.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      const center = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      let v = panBy(this.viewport, center.x - this.pinch.center.x, center.y - this.pinch.center.y);
      if (this.pinch.distance > 0 && distance > 0) {
        v = zoomAt(v, distance / this.pinch.distance, center);
      }
      this.viewport = v;
      this.pinch = { distance, center };
    } else if (this.interaction?.pointerId === id) {
      this.updateInteraction(pos, shift);
    } else if (this.drawPointerId === id && this.drawing) {
      this.drawing = { start: this.drawing.start, end: screenToWorld(pos, this.viewport) };
    } else if (this.panPointerId === id) {
      this.viewport = panBy(this.viewport, pos.x - prev.x, pos.y - prev.y);
    }
  }

  pointerUp(id: number, cancelled = false) {
    this.pointers.delete(id);
    if (this.interaction?.pointerId === id) this.finishInteraction(cancelled);
    if (this.drawPointerId === id) {
      const draft = cancelled ? null : this.liveDraft;
      this.drawing = null;
      this.drawPointerId = null;
      if (draft) this.pending = draft;
    }
    if (this.panPointerId === id) {
      this.panPointerId = null;
      this.isPanning = false;
    }
    if (this.pointers.size < 2) {
      this.pinch = null;
    }
  }

  private startPinch() {
    const [a, b] = [...this.pointers.values()];
    this.pinch = {
      distance: Math.hypot(a.x - b.x, a.y - b.y),
      center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    };
  }

  get isGesturing() {
    return this.isPanning || this.pinch !== null || this.drawing !== null || this.interaction !== null;
  }
}
