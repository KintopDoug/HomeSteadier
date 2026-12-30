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
  worldToLocal,
  type Viewport,
} from "../garden/gardenGeometry";
import { DRAW_TOOLS, type BedDraft, type ToolId } from "../garden/drawing";
import {
  MAX_POLYGON_VERTICES,
  MIN_POLYGON_VERTICES,
  canAddVertex,
  canClose,
  nextPolygonPoint,
  polygonDraft,
  selfIntersects,
} from "../garden/polygonDraw";
import { RULER_MIN_PX, dragRulerEnd, lockAngle, moveRuler, rotateRuler, rulerLength, snapRulerStart, type Ruler } from "../garden/ruler";
import { snapPlantingMove, snapPlantingPoint } from "../garden/plantingSnap";
import { gridSizeMetres, snapStepMetres, snapToStep, type UnitSystem } from "../garden/units";
import {
  MAX_DIMENSION_M,
  dragHandle,
  insertVertex,
  nearestEdge,
  removeVertexAt,
  shapeHandles,
  type HandleId,
} from "../garden/shapeEdit";
import { session } from "../stores/SessionStore";
import { loadGridVisible, saveGridVisible } from "../garden/bedGrid";
import { loadDimensionLabelsVisible, saveDimensionLabelsVisible } from "../garden/dimensionLabels";
import { loadSnapGridVisible, saveSnapGridVisible } from "../garden/snapGrid";
import {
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
  type History,
  type HistoryEntry,
} from "../garden/history";
import {
  clonePlanting,
  fillBedShape,
  outlineInsideBed,
  plantingInsideBed,
  plantingOutline,
  pointInBed,
  samePlantingShape,
  toPlantingArea,
  toPlantingRequest,
  translatePlanting,
  type CropOption,
  type PlantingArea,
  type PlantingShape,
} from "../garden/planting";

export interface GardenBed {
  id: number;
  name: string;
  sunlightHours: number;
  placement: BedPlacement;
  /** Crop planting areas inside the bed (#184), in bed-local coordinates. */
  plantings: PlantingArea[];
}

/** The editable, non-geometric details of a bed. */
export interface BedDetails {
  name: string;
  sunlightHours: number;
}

/** One committed move, rotation, reshape or detail edit, kept so that undo (#85) can reverse it. */
export interface BedChange {
  bedId: number;
  before: BedPlacement;
  after: BedPlacement;
  beforeDetails: BedDetails;
  afterDetails: BedDetails;
}

/** A bed that was deleted, kept so that undo (#85) can bring it back. */
export interface BedDeletion {
  bed: GardenBed;
}

/** What an edit step restores: a bed's placement and details. */
export interface BedState {
  placement: BedPlacement;
  details: BedDetails;
}

/** What Ctrl+C keeps (#194): a copy of the bed, with its plantings, that does not follow later edits to the original. */
interface BedClipboard {
  name: string;
  sunlightHours: number;
  placement: BedPlacement;
  plantings: Array<{ cropTypeId: number; shape: PlantingShape }>;
  /** Pastes made from this snapshot, so each one steps one more offset. */
  pasted: number;
}

const COPY_SUFFIX = " (copy)";
const MAX_NAME_LENGTH = 255;

type BedHistoryEntry = HistoryEntry<GardenBed, BedState, PlantingArea>;

export type BedSaveStatus = "idle" | "saving" | "saved" | "error";

/** Rotation snaps to this many degrees unless Shift is held. */
export const ROTATION_STEP_DEG = 15;
/** A click within this many px of the first corner closes the polygon. */
export const POLYGON_CLOSE_RADIUS_PX = 10;
/** A press that moves more than this many px is a drag, not a click. */
const TAP_SLOP_PX = 5;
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
  Math.abs(a.rotationDeg - b.rotationDeg) < 1e-9 &&
  JSON.stringify(a.shape) === JSON.stringify(b.shape);

const detailsOf = (bed: GardenBed): BedDetails => ({ name: bed.name, sunlightHours: bed.sunlightHours });

const cloneBed = (bed: GardenBed): GardenBed => ({
  ...detailsOf(bed),
  id: bed.id,
  placement: clonePlacement(bed.placement),
  plantings: bed.plantings.map(clonePlanting),
});

const toRequest = (name: string, sunlightHours: number, placement: BedPlacement): GardenBedRequest => ({
  name,
  shapeType: placement.shape.kind,
  geometry: toGeometry(placement.shape),
  sunlightHours,
  positionX: placement.position.x,
  positionY: placement.position.y,
  rotationDeg: placement.rotationDeg,
});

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
  | { kind: "rotate"; bedId: number; pointerId: number; before: BedPlacement }
  | { kind: "handle"; bedId: number; pointerId: number; handle: HandleId; before: BedPlacement };

/** A click within this many px of a polygon edge counts as on the edge. */
const EDGE_HIT_PX = 8;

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
    plantings: (bed.plantings ?? []).map(toPlantingArea).filter((p): p is PlantingArea => p !== null),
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
  shiftKey?: boolean;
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
  /** Whether the 1 ft / 1 m grid shows inside beds; remembered in localStorage. */
  gridVisible = loadGridVisible();
  /** Whether the canvas-wide snap grid (6 in / 10 cm, anchored at the world origin) shows; remembered in localStorage. Snapping itself is unaffected. */
  snapGridVisible = loadSnapGridVisible();
  /** Whether dimension labels show on the placed beds; remembered in localStorage. */
  dimensionLabelsVisible = loadDimensionLabelsVisible();
  /** The drag in progress, in world metres. */
  drawing: { start: Point; end: Point } | null = null;
  /** Temporary rulers (#171), in world metres. Never saved, never part of undo/redo; they live and die with this view model. */
  rulers: Ruler[] = [];
  /** The ruler being dragged out, and whether its start snapped to a bed edge. */
  rulerDraft: { start: Point; end: Point; snapped: boolean } | null = null;
  /** Corners placed so far by the Polygon tool, in world metres. */
  polygonVertices: Point[] = [];
  /** Where the pointer is while drawing a polygon, and whether Shift is held. */
  polygonCursor: Point | null = null;
  polygonShift = false;
  /** Why the last click was refused, until the next valid move or click. */
  polygonRefusal: string | null = null;
  /** A finished drawing waiting for a name in the panel. */
  pending: BedDraft | null = null;
  isSaving = false;
  saveError: string | null = null;

  /** State of saving a moved or rotated bed (separate from `isSaving`, which is for new beds). */
  bedSaveStatus: BedSaveStatus = "idle";
  bedSaveError: string | null = null;
  /** Every committed move/rotation, oldest first. Undo (#85) reads this. */
  changes: BedChange[] = [];
  /** Every deleted bed, oldest first. Undo (#85) reads this. */
  deletions: BedDeletion[] = [];

  /** Undo/redo steps for this session and garden (#85). Replaced, never mutated; see garden/history.ts. */
  history: History<GardenBed, BedState, PlantingArea> = emptyHistory();
  /** The in-app clipboard (#194). Lives for this page visit only. */
  clipboard: BedClipboard | null = null;
  /** True while a paste is being saved; blocks a second paste. */
  isPasting = false;
  /** Why the last paste was refused, or which plantings were not copied. */
  pasteMessage: string | null = null;
  /** True while an undo or redo is being applied to the API. */
  isUndoing = false;
  /** Why the last undo/redo was skipped, shown without blocking. */
  historyMessage: string | null = null;

  /** The selected polygon corner, for Delete and the context menu. */
  selectedVertex: number | null = null;
  vertexMenu: { index: number; x: number; y: number } | null = null;
  /** Why the last reshape was refused, until the next edit or selection. */
  editRefusal: string | null = null;
  confirmingDelete = false;
  isDeleting = false;
  deleteError: string | null = null;

  // ---- planting areas (#184) ----
  /** The crop picked in the search box; new areas are drawn with it. */
  plantingCrop: CropOption | null = null;
  /** Set while the user draws a planting area inside the selected bed. */
  plantingDraw: "rectangle" | "polygon" | null = null;
  /** The rectangle drag in progress, in bed-local metres. */
  plantingDrag: { start: Point; end: Point } | null = null;
  /** Corners placed so far of a polygon planting area, bed-local. */
  plantingVertices: Point[] = [];
  plantingCursor: Point | null = null;
  plantingShift = false;
  /** Why the last planting draft or move was refused, until the next valid action. */
  plantingRefusal: string | null = null;
  /** Why the last planting save failed. */
  plantingError: string | null = null;
  selectedPlantingId: number | null = null;
  isSavingPlanting = false;
  private plantingPointerId: number | null = null;
  private plantingMove: { bedId: number; plantingId: number; pointerId: number; start: Point; before: PlantingArea } | null = null;

  private interaction: Interaction | null = null;
  private lastSaved = new Map<number, BedPlacement>();
  private lastSavedDetails = new Map<number, BedDetails>();
  private unsavedDetails = new Map<number, BedDetails>();
  private inFlight = new Set<number>();
  private dirty = new Set<number>();
  private unsaved = new Map<number, BedPlacement>();
  private hasFitted = false;
  private pointers = new Map<number, Point>();
  private pinch: { distance: number; center: Point } | null = null;
  private panPointerId: number | null = null;
  private drawPointerId: number | null = null;
  private rulerPointerId: number | null = null;
  /** An existing ruler being edited (#180): which part is dragged, and the ruler as it was when the drag began. */
  rulerEdit: {
    id: number;
    kind: "start" | "end" | "move" | "rotate";
    pointerId: number;
    original: Ruler;
    grab: Point;
    snapped: boolean;
  } | null = null;
  private nextRulerId = 1;
  private tap: { pointerId: number; start: Point; touch: boolean; moved: boolean } | null = null;

  constructor(farmId: string | number | undefined) {
    this.farmId = farmId === undefined ? undefined : Number(farmId);
    makeAutoObservable(this, {}, { autoBind: true });
  }

  /** Polygon edge-length labels appear only on the selected bed, so the unselected plan stays uncluttered. */
  showsPolygonEdgeLabels(bedId: number): boolean {
    return bedId === this.selectedBedId;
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
        this.lastSavedDetails = new Map(this.beds.map((b) => [b.id, detailsOf(b)]));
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
    if (id !== this.selectedBedId) {
      this.confirmingDelete = false;
      this.cancelPlantingDraw();
      this.selectedPlantingId = null;
      this.plantingRefusal = null;
      this.plantingError = null;
    }
    this.selectedBedId = id;
    this.selectedVertex = null;
    this.vertexMenu = null;
    this.editRefusal = null;
    this.deleteError = null;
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
  /** Pointer down on a bed, with any tool: selects it and starts a move (the tool is left unchanged). */
  beginMove(bedId: number, pointerId: number, pointerType: string, button: number, pos: Point) {
    const bed = this.beds.find((b) => b.id === bedId);
    if (!bed || this.pending || this.isSpaceDown || button !== 0 || this.polygonVertices.length > 0 || this.tool === "ruler") return;
    if (this.plantingDraw || this.plantingMove) return;
    if (pointerType === "touch" && this.pointers.size > 0) return;
    this.selectedPlantingId = null;
    if (bedId !== this.selectedBedId) this.selectBed(bedId);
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
    if (!bed || button !== 0 || this.pending || this.interaction || this.tool === "ruler" || this.plantingDraw || this.plantingMove) return;
    this.interaction = { kind: "rotate", bedId: bed.id, pointerId, before: clonePlacement(bed.placement) };
  }

  /** Pointer down on a shape handle (a rectangle edge or corner, the circle's radius, or a polygon corner) of the selected bed. */
  beginHandle(handle: HandleId, pointerId: number, button: number) {
    const bed = this.selectedBed;
    if (!bed || button !== 0 || this.pending || this.interaction || this.isSpaceDown || this.tool === "ruler" || this.plantingDraw || this.plantingMove) return;
    this.selectedPlantingId = null;
    this.editRefusal = null;
    this.vertexMenu = null;
    this.selectedVertex = handle.kind === "vertex" ? handle.index : null;
    this.interaction = { kind: "handle", bedId: bed.id, pointerId, handle, before: clonePlacement(bed.placement) };
  }

  /** Handles of the selected bed, in world metres. */
  get shapeHandles() {
    const bed = this.selectedBed;
    return bed && !this.pending ? shapeHandles(bed.placement) : [];
  }

  private updateInteraction(pos: Point, shift: boolean) {
    const it = this.interaction;
    const bed = it && this.beds.find((b) => b.id === it.bedId);
    if (!it || !bed) return;
    const world = screenToWorld(pos, this.viewport);
    if (it.kind === "handle") {
      const next = dragHandle(it.before, it.handle, world, this.unitSystem);
      if (next) {
        bed.placement = next;
        this.editRefusal = null;
      } else {
        this.editRefusal = it.handle.kind === "vertex" ? "That corner would make the edges cross." : null;
      }
      return;
    }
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

  private async commitChange(bed: GardenBed, before: BedPlacement, beforeDetails: BedDetails = detailsOf(bed)) {
    // Changes made while a save is in flight share one undo record, from the first `before`.
    if (!this.unsaved.has(bed.id)) {
      this.unsaved.set(bed.id, before);
      this.unsavedDetails.set(bed.id, beforeDetails);
    }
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
        const sentDetails = detailsOf(bed);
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
            const savedDetails = this.lastSavedDetails.get(bedId);
            if (current && saved) current.placement = clonePlacement(saved);
            if (current && savedDetails) Object.assign(current, savedDetails);
            this.unsaved.delete(bedId);
            this.unsavedDetails.delete(bedId);
            this.bedSaveStatus = "error";
            this.bedSaveError = getApiErrorMessage(error, "Unable to save the bed. It was returned to its last saved state.");
          });
          return;
        }
        runInAction(() => {
          this.lastSaved.set(bedId, sent);
          this.lastSavedDetails.set(bedId, sentDetails);
        });
      } while (this.dirty.has(bedId));
      runInAction(() => {
        const before = this.unsaved.get(bedId);
        const after = this.lastSaved.get(bedId);
        const beforeDetails = this.unsavedDetails.get(bedId);
        const afterDetails = this.lastSavedDetails.get(bedId);
        this.unsaved.delete(bedId);
        this.unsavedDetails.delete(bedId);
        if (before && after && beforeDetails && afterDetails) {
          this.changes.push({ bedId, before, after: clonePlacement(after), beforeDetails, afterDetails: { ...afterDetails } });
          this.history = record(this.history, {
            kind: "edit",
            bedId,
            before: { placement: clonePlacement(before), details: { ...beforeDetails } },
            after: { placement: clonePlacement(after), details: { ...afterDetails } },
          });
        }
        this.bedSaveStatus = "saved";
      });
    } finally {
      runInAction(() => this.inFlight.delete(bedId));
    }
  }

  // ---- editing details, shape and deleting ----
  /** Applies an edit to the selected bed and saves it. Returns false when no bed can be edited right now. */
  private edit(mutate: (bed: GardenBed) => void): boolean {
    const bed = this.selectedBed;
    if (!bed || this.pending || this.interaction) return false;
    const before = clonePlacement(bed.placement);
    const beforeDetails = detailsOf(bed);
    mutate(bed);
    this.editRefusal = null;
    void this.commitChange(bed, before, beforeDetails);
    return true;
  }

  /** Each setter returns an error message, or null when the value was applied (or unchanged). */
  setBedName(name: string): string | null {
    const value = name.trim();
    if (!value) return "Name is required.";
    if (value.length > 255) return "Name must be 255 characters or fewer.";
    if (value === this.selectedBed?.name) return null;
    this.edit((b) => {
      b.name = value;
    });
    return null;
  }

  setBedSunlight(hours: number): string | null {
    if (!Number.isFinite(hours) || hours < 0 || hours > 24) return "Sunlight hours must be between 0 and 24.";
    if (hours === this.selectedBed?.sunlightHours) return null;
    this.edit((b) => {
      b.sunlightHours = hours;
    });
    return null;
  }

  /** Rectangle width/length, in metres. */
  setRectangleSize(width: number, length: number): string | null {
    const shape = this.selectedBed?.placement.shape;
    if (shape?.kind !== "rectangle") return null;
    for (const v of [width, length]) {
      if (!(v > 0) || v > MAX_DIMENSION_M) return `Must be greater than 0 and at most ${MAX_DIMENSION_M} m.`;
    }
    if (width === shape.width && length === shape.length) return null;
    this.edit((b) => {
      b.placement.shape = { kind: "rectangle", width, length };
    });
    return null;
  }

  setCircleRadius(radius: number): string | null {
    const shape = this.selectedBed?.placement.shape;
    if (shape?.kind !== "circle") return null;
    if (!(radius > 0) || radius > MAX_DIMENSION_M) return `Must be greater than 0 and at most ${MAX_DIMENSION_M} m.`;
    if (radius === shape.radius) return null;
    this.edit((b) => {
      b.placement.shape = { kind: "circle", radius };
    });
    return null;
  }

  /** Position of the bed's origin (its centre, for rectangles and circles), in metres. */
  setBedPosition(x: number, y: number): string | null {
    if (![x, y].every((v) => Number.isFinite(v) && Math.abs(v) <= 100_000)) return "Position must be within 100000 m of the origin.";
    const p = this.selectedBed?.placement.position;
    if (p && p.x === x && p.y === y) return null;
    this.edit((b) => {
      b.placement.position = { x, y };
    });
    return null;
  }

  setBedRotation(degrees: number): string | null {
    if (!Number.isFinite(degrees)) return "Rotation must be a number.";
    const value = normalizeDegrees(degrees);
    if (value === this.selectedBed?.placement.rotationDeg) return null;
    this.edit((b) => {
      b.placement.rotationDeg = value;
    });
    return null;
  }

  /** Double-click on the selected polygon: adds a corner on the nearest edge. Returns true when one was added. */
  addVertexAt(pos: Point): boolean {
    const bed = this.selectedBed;
    if (!bed || bed.placement.shape.kind !== "polygon" || this.pending || this.interaction) return false;
    const local = worldToLocal(screenToWorld(pos, this.viewport), bed.placement);
    const hit = nearestEdge(bed.placement.shape.vertices, local, EDGE_HIT_PX / this.viewport.scale);
    if (!hit) return false;
    const next = insertVertex(bed.placement.shape, hit.index, hit.point);
    if (!next) {
      this.editRefusal = "A polygon can have at most 50 corners.";
      return false;
    }
    this.edit((b) => {
      b.placement.shape = next;
    });
    this.selectedVertex = hit.index + 1;
    return true;
  }

  /** Removes a polygon corner (the selected one by default); a polygon keeps at least three. */
  removeVertex(index: number | null = this.selectedVertex): boolean {
    this.vertexMenu = null;
    const bed = this.selectedBed;
    if (!bed || index === null || bed.placement.shape.kind !== "polygon" || this.pending || this.interaction) return false;
    const next = removeVertexAt(bed.placement.shape, index);
    if (!next) {
      this.editRefusal =
        bed.placement.shape.vertices.length <= MIN_POLYGON_VERTICES
          ? `A polygon needs at least ${MIN_POLYGON_VERTICES} corners.`
          : "Removing that corner would make the edges cross.";
      return false;
    }
    this.edit((b) => {
      b.placement.shape = next;
    });
    this.selectedVertex = null;
    return true;
  }

  openVertexMenu(index: number, x: number, y: number) {
    if (this.pending || this.interaction) return;
    this.selectedVertex = index;
    this.vertexMenu = { index, x, y };
  }

  closeVertexMenu() {
    this.vertexMenu = null;
  }

  requestDelete() {
    if (!this.selectedBed || this.pending || this.interaction) return;
    this.deleteError = null;
    this.confirmingDelete = true;
  }

  cancelDelete() {
    if (this.isDeleting) return;
    this.confirmingDelete = false;
  }

  /** Deletes the selected bed (after the confirmation). The API removes the bed's crop links. */
  async confirmDelete(): Promise<boolean> {
    const bed = this.selectedBed;
    const gardenId = this.garden?.id;
    if (!bed || gardenId === undefined || this.isDeleting) return false;
    this.isDeleting = true;
    this.deleteError = null;
    try {
      await GardenApi.deleteBedAsync(toNumber(gardenId), bed.id);
      runInAction(() => {
        const index = this.beds.findIndex((b) => b.id === bed.id);
        if (index >= 0) this.beds.splice(index, 1);
        this.deletions.push({ bed: cloneBed(bed) });
        this.history = record(this.history, { kind: "delete", bedId: bed.id, bed: cloneBed(bed) });
        for (const map of [this.lastSaved, this.lastSavedDetails, this.unsaved, this.unsavedDetails]) map.delete(bed.id);
        this.dirty.delete(bed.id);
        this.confirmingDelete = false;
        this.selectBed(null);
      });
      return true;
    } catch (error) {
      runInAction(() => {
        this.deleteError = getApiErrorMessage(error, "Unable to delete the bed. Please try again.");
      });
      return false;
    } finally {
      runInAction(() => {
        this.isDeleting = false;
      });
    }
  }

  // ---- undo / redo (#85) ----
  get canUndo() {
    return canUndo(this.history);
  }

  get canRedo() {
    return canRedo(this.history);
  }

  /** Undo/redo wait while anything is being saved, so the step they apply is the one the user sees. */
  private get historyBlocked() {
    return this.isUndoing || this.isSaving || this.isDeleting || this.pending !== null || this.interaction !== null || this.inFlight.size > 0 || this.polygonVertices.length > 0 || this.isSavingPlanting || this.plantingMove !== null || this.isPasting;
  }

  dismissHistoryMessage() {
    this.historyMessage = null;
  }

  async undo(): Promise<boolean> {
    return this.step("undo");
  }

  async redo(): Promise<boolean> {
    return this.step("redo");
  }

  private async step(direction: "undo" | "redo"): Promise<boolean> {
    const entry = direction === "undo" ? peekUndo(this.history) : peekRedo(this.history);
    const gardenId = this.garden?.id;
    if (!entry || gardenId === undefined || this.historyBlocked) return false;
    this.isUndoing = true;
    this.historyMessage = null;
    try {
      const replacement = await this.apply(entry, direction, toNumber(gardenId));
      runInAction(() => {
        if (direction === "undo") this.history = undone(this.history, replacement);
        else this.history = redone(this.history, replacement);
        if (replacement && replacement.bedId !== entry.bedId) this.history = remapBedId(this.history, entry.bedId, replacement.bedId);
        if (replacement?.plantingId !== undefined && entry.plantingId !== undefined && replacement.plantingId !== entry.plantingId) {
          this.history = remapPlantingId(this.history, replacement.bedId, entry.plantingId, replacement.plantingId);
        }
      });
      return true;
    } catch (error) {
      runInAction(() => {
        this.history = direction === "undo" ? skipUndo(this.history) : skipRedo(this.history);
        this.historyMessage = `Could not ${direction} that step, so it was skipped. ${getApiErrorMessage(error, "The bed may have been changed or deleted by someone else.")}`;
      });
      return false;
    } finally {
      runInAction(() => {
        this.isUndoing = false;
      });
    }
  }

  /** Applies one entry in one direction, saving it to the API. Throws when it cannot be applied. Returns an updated entry when the bed got a new id. */
  private async apply(entry: BedHistoryEntry, direction: "undo" | "redo", gardenId: number): Promise<BedHistoryEntry | undefined> {
    if (entry.kind === "plantingCreate" || entry.kind === "plantingDelete" || entry.kind === "plantingEdit") {
      return this.applyPlanting(entry, direction, gardenId);
    }
    // create/paste are undone by deleting; delete is undone by creating (and the reverse for redo).
    const removes = (entry.kind === "create" || entry.kind === "paste") === (direction === "undo");
    if (entry.kind !== "edit") {
      if (removes) {
        if (!this.beds.some((b) => b.id === entry.bedId)) throw new Error("That bed no longer exists.");
        await GardenApi.deleteBedAsync(gardenId, entry.bedId);
        runInAction(() => {
          this.removeBedLocally(entry.bedId);
        });
        return undefined;
      }
      const source = entry.bed!;
      const created = await GardenApi.createBedAsync(gardenId, toRequest(source.name, source.sunlightHours, source.placement));
      const bed = toGardenBed(created);
      if (!bed) throw new Error("The bed could not be re-created.");
      runInAction(() => {
        this.beds.push(bed);
        this.lastSaved.set(bed.id, clonePlacement(bed.placement));
        this.lastSavedDetails.set(bed.id, detailsOf(bed));
        this.selectBed(bed.id);
      });
      if (entry.kind === "paste") {
        // A paste is one step: redo brings back the plantings with the bed.
        for (const planting of source.plantings) {
          const area = toPlantingArea(await GardenApi.createPlantingAsync(gardenId, bed.id, toPlantingRequest(planting.cropTypeId, planting.shape)));
          if (area) runInAction(() => this.beds.find((b) => b.id === bed.id)?.plantings.push(area));
        }
      }
      return { ...entry, bedId: bed.id, bed: cloneBed(this.beds.find((b) => b.id === bed.id) ?? bed) };
    }
    const bed = this.beds.find((b) => b.id === entry.bedId);
    if (!bed) throw new Error("That bed no longer exists.");
    const target = (direction === "undo" ? entry.before : entry.after)!;
    await GardenApi.updateBedAsync(gardenId, bed.id, toRequest(target.details.name, target.details.sunlightHours, target.placement));
    runInAction(() => {
      bed.placement = clonePlacement(target.placement);
      Object.assign(bed, target.details);
      this.lastSaved.set(bed.id, clonePlacement(target.placement));
      this.lastSavedDetails.set(bed.id, { ...target.details });
      this.selectBed(bed.id);
    });
    return undefined;
  }

  /** Applies a planting entry (#184): create/delete swap places on undo, and a re-created area gets a new id. */
  private async applyPlanting(entry: BedHistoryEntry, direction: "undo" | "redo", gardenId: number): Promise<BedHistoryEntry | undefined> {
    const bed = this.beds.find((b) => b.id === entry.bedId);
    if (!bed) throw new Error("That bed no longer exists.");
    if (entry.kind !== "plantingEdit") {
      const removes = (entry.kind === "plantingCreate") === (direction === "undo");
      if (removes) {
        if (!bed.plantings.some((p) => p.id === entry.plantingId)) throw new Error("That planting area no longer exists.");
        await GardenApi.deletePlantingAsync(gardenId, bed.id, entry.plantingId!);
        runInAction(() => {
          bed.plantings = bed.plantings.filter((p) => p.id !== entry.plantingId);
          if (this.selectedPlantingId === entry.plantingId) this.selectedPlantingId = null;
          this.selectBed(bed.id);
        });
        return undefined;
      }
      const source = entry.planting!;
      const created = toPlantingArea(await GardenApi.createPlantingAsync(gardenId, bed.id, toPlantingRequest(source.cropTypeId, source.shape)));
      if (!created) throw new Error("The planting area could not be re-created.");
      runInAction(() => {
        bed.plantings.push(created);
        this.selectBed(bed.id);
        this.selectedPlantingId = created.id;
      });
      return { ...entry, plantingId: created.id, planting: clonePlanting(created) };
    }
    const item = bed.plantings.find((p) => p.id === entry.plantingId);
    if (!item) throw new Error("That planting area no longer exists.");
    const target = (direction === "undo" ? entry.beforePlanting : entry.afterPlanting)!;
    const updated = toPlantingArea(await GardenApi.updatePlantingAsync(gardenId, bed.id, item.id, toPlantingRequest(target.cropTypeId, target.shape)));
    runInAction(() => {
      Object.assign(item, clonePlanting(updated ?? target), { id: item.id, bedId: bed.id });
      this.selectBed(bed.id);
      this.selectedPlantingId = item.id;
    });
    return undefined;
  }

  private removeBedLocally(bedId: number) {
    const index = this.beds.findIndex((b) => b.id === bedId);
    if (index >= 0) this.beds.splice(index, 1);
    for (const map of [this.lastSaved, this.lastSavedDetails, this.unsaved, this.unsavedDetails]) map.delete(bedId);
    this.dirty.delete(bedId);
    if (this.selectedBedId === bedId) {
      this.confirmingDelete = false;
      this.selectBed(null);
    }
  }

  // ---- copy and paste (#194) ----
  /** Ctrl+C: keeps a snapshot of the selected bed. Returns false (and does nothing) when there is nothing to copy right now. */
  copyBed(): boolean {
    const bed = this.selectedBed;
    if (!bed || this.pending || this.interaction || this.drawing || this.isSaving || this.isPasting || this.polygonVertices.length > 0) return false;
    this.clipboard = {
      name: bed.name,
      sunlightHours: bed.sunlightHours,
      placement: clonePlacement(bed.placement),
      plantings: bed.plantings.map((p) => ({ cropTypeId: p.cropTypeId, shape: clonePlanting(p).shape })),
      pasted: 0,
    };
    this.pasteMessage = null;
    return true;
  }

  /** Ctrl+V: saves a new bed from the clipboard, one grid step further right and down each time. Resolves true when the bed was created. */
  async pasteBed(): Promise<boolean> {
    const clip = this.clipboard;
    const gardenId = this.garden?.id;
    if (!clip || gardenId === undefined || this.historyBlocked) return false;
    const system = this.unitSystem;
    const offset = gridSizeMetres(system) * (clip.pasted + 1);
    const placement = clonePlacement(clip.placement);
    placement.position = { x: snapToStep(placement.position.x + offset, system), y: snapToStep(placement.position.y + offset, system) };
    this.pasteMessage = null;
    if (Math.abs(placement.position.x) > MAX_DIMENSION_M || Math.abs(placement.position.y) > MAX_DIMENSION_M) {
      this.pasteMessage = `The copy would be more than ${MAX_DIMENSION_M} m from the origin, so it was not pasted.`;
      return false;
    }
    const name = clip.name.slice(0, MAX_NAME_LENGTH - COPY_SUFFIX.length) + COPY_SUFFIX;
    this.isPasting = true;
    try {
      const created = toGardenBed(await GardenApi.createBedAsync(toNumber(gardenId), toRequest(name, clip.sunlightHours, placement)));
      if (!created) throw new Error("The copy could not be read.");
      runInAction(() => {
        this.beds.push(created);
        this.lastSaved.set(created.id, clonePlacement(created.placement));
        this.lastSavedDetails.set(created.id, detailsOf(created));
        clip.pasted += 1;
        this.selectBed(created.id);
      });
      let failed = 0;
      for (const planting of clip.plantings) {
        try {
          const area = toPlantingArea(await GardenApi.createPlantingAsync(toNumber(gardenId), created.id, toPlantingRequest(planting.cropTypeId, planting.shape)));
          if (!area) throw new Error("unreadable");
          runInAction(() => this.beds.find((b) => b.id === created.id)?.plantings.push(area));
        } catch {
          failed += 1;
        }
      }
      runInAction(() => {
        this.history = record(this.history, { kind: "paste", bedId: created.id, bed: cloneBed(this.beds.find((b) => b.id === created.id) ?? created) });
        if (failed > 0) {
          this.pasteMessage = `The bed was copied, but ${failed} of ${clip.plantings.length} planting areas could not be copied.`;
        }
      });
      return true;
    } catch (error) {
      runInAction(() => {
        this.pasteMessage = getApiErrorMessage(error, "Unable to copy the bed. Please try again.");
      });
      return false;
    } finally {
      runInAction(() => {
        this.isPasting = false;
      });
    }
  }

  dismissPasteMessage() {
    this.pasteMessage = null;
  }

  // ---- tools & drawing ----
  get unitSystem(): UnitSystem {
    return session.unitSystem;
  }

  /** The draft for the drag in progress (null while the drag is under one snap step). */
  get liveDraft(): BedDraft | null {
    if (!this.drawing || this.tool === "select" || this.tool === "polygon" || this.tool === "ruler") return null;
    return DRAW_TOOLS[this.tool].fromDrag(this.drawing.start, this.drawing.end, this.unitSystem);
  }

  setGridVisible(visible: boolean) {
    this.gridVisible = visible;
    saveGridVisible(visible);
  }

  setSnapGridVisible(visible: boolean) {
    this.snapGridVisible = visible;
    saveSnapGridVisible(visible);
  }

  setDimensionLabelsVisible(visible: boolean) {
    this.dimensionLabelsVisible = visible;
    saveDimensionLabelsVisible(visible);
  }

  setTool(tool: ToolId) {
    this.cancelDrawing();
    this.tool = tool;
  }

  /**
   * The next polygon corner if the pointer were clicked now: snapped, with the length of the edge it makes and whether it
   * would close the shape. `valid` is false when the corner is refused (edges would cross, too many corners).
   */
  get polygonPreview(): { point: Point; length: number; closing: boolean; valid: boolean } | null {
    const placed = this.polygonVertices;
    if (this.tool !== "polygon" || placed.length === 0 || !this.polygonCursor) return null;
    const last = placed[placed.length - 1];
    const first = placed[0];
    const nearFirst =
      placed.length >= MIN_POLYGON_VERTICES &&
      Math.hypot(this.polygonCursor.x - first.x, this.polygonCursor.y - first.y) * this.viewport.scale <= POLYGON_CLOSE_RADIUS_PX;
    const point = nearFirst ? first : nextPolygonPoint(placed, this.polygonCursor, this.polygonShift, this.unitSystem);
    return {
      point,
      length: Math.hypot(point.x - last.x, point.y - last.y),
      closing: nearFirst,
      valid: nearFirst ? canClose(placed) : canAddVertex(placed, point),
    };
  }

  private polygonRefusalReason(closing: boolean): string {
    if (closing) return "Closing here would make the edges cross.";
    if (this.polygonVertices.length >= MAX_POLYGON_VERTICES) return `A polygon can have at most ${MAX_POLYGON_VERTICES} corners. Press Enter to finish it.`;
    return "That corner would make the edges cross.";
  }

  private polygonTap(world: Point) {
    this.polygonCursor = world;
    if (this.polygonVertices.length === 0) {
      this.polygonVertices = [nextPolygonPoint([], world, false, this.unitSystem)];
      this.polygonRefusal = null;
      return;
    }
    const preview = this.polygonPreview;
    if (!preview) return;
    if (!preview.valid) {
      this.polygonRefusal = this.polygonRefusalReason(preview.closing);
    } else if (preview.closing) {
      this.closePolygon();
    } else {
      this.polygonVertices.push(preview.point);
      this.polygonRefusal = null;
    }
  }

  /** Enter (or clicking the first corner): finishes the outline and opens the save panel. */
  closePolygon() {
    if (this.polygonVertices.length === 0) return;
    if (this.polygonVertices.length < MIN_POLYGON_VERTICES) {
      this.polygonRefusal = `A polygon needs at least ${MIN_POLYGON_VERTICES} corners.`;
      return;
    }
    if (!canClose(this.polygonVertices)) {
      this.polygonRefusal = this.polygonRefusalReason(true);
      return;
    }
    this.pending = polygonDraft(this.polygonVertices);
    this.clearPolygon();
  }

  /** Backspace: removes the last corner. */
  removeLastVertex() {
    this.polygonVertices.pop();
    this.polygonRefusal = null;
  }

  private clearPolygon() {
    this.polygonVertices = [];
    this.polygonCursor = null;
    this.polygonRefusal = null;
    this.tap = null;
  }

  // ---- rulers (#171) ----
  /** A click on a bed selects it, except with the Ruler tool, whose presses only ever draw. */
  clickBed(id: number) {
    if (this.tool !== "ruler") this.selectBed(id);
  }

  /** Pointer down on a handle of a placed ruler (Ruler tool only): an end, the centre (move) or the rotation handle. */
  beginRulerEdit(id: number, kind: "start" | "end" | "move" | "rotate", pointerId: number, button: number, pos: Point) {
    const ruler = this.rulers.find((r) => r.id === id);
    if (!ruler || button !== 0 || this.tool !== "ruler" || this.pending || this.isSpaceDown || this.rulerDraft || this.rulerEdit) return;
    this.rulerEdit = { id, kind, pointerId, original: ruler, grab: screenToWorld(pos, this.viewport), snapped: false };
  }

  private updateRulerEdit(pos: Point, shift: boolean) {
    const edit = this.rulerEdit;
    if (!edit) return;
    const world = screenToWorld(pos, this.viewport);
    let next: Ruler;
    let snapped = false;
    if (edit.kind === "move") {
      next = moveRuler(edit.original, { x: world.x - edit.grab.x, y: world.y - edit.grab.y });
    } else if (edit.kind === "rotate") {
      next = rotateRuler(edit.original, world, shift);
    } else {
      ({ ruler: next, snapped } = dragRulerEnd(edit.original, edit.kind, world, this.beds.map((b) => b.placement), this.viewport.scale, shift));
    }
    this.rulerEdit = { ...edit, snapped };
    this.rulers = this.rulers.map((r) => (r.id === edit.id ? next : r));
  }

  private finishRulerEdit(cancelled: boolean) {
    const edit = this.rulerEdit;
    this.rulerEdit = null;
    if (!edit) return;
    const current = this.rulers.find((r) => r.id === edit.id);
    // A cancelled drag, or one that collapses the ruler to nothing, puts it back as it was.
    if (current && (cancelled || rulerLength(current.start, current.end) * this.viewport.scale < RULER_MIN_PX)) {
      this.rulers = this.rulers.map((r) => (r.id === edit.id ? edit.original : r));
    }
  }

  removeRuler(id: number) {
    this.rulers = this.rulers.filter((r) => r.id !== id);
  }

  clearRulers() {
    this.rulers = [];
  }

  /** The length of the ruler being drawn, in metres. */
  get rulerDraftLength(): number {
    return this.rulerDraft ? rulerLength(this.rulerDraft.start, this.rulerDraft.end) : 0;
  }

  private beginRuler(id: number, pos: Point): boolean {
    if (this.pending || this.pointers.size !== 1 || this.rulerEdit) return false;
    const world = screenToWorld(pos, this.viewport);
    const { point, snapped } = snapRulerStart(world, this.beds.map((b) => b.placement), this.viewport.scale);
    this.rulerDraft = { start: point, end: point, snapped };
    this.rulerPointerId = id;
    return true;
  }

  cancelDrawing() {
    this.cancelPlantingDraw();
    this.rulerDraft = null;
    this.rulerPointerId = null;
    this.clearPolygon();
    this.drawing = null;
    this.drawPointerId = null;
    this.pending = null;
    this.saveError = null;
  }

  /** Esc: abandons a drag in progress, or an unsaved draft. */
  escape() {
    if (this.rulerEdit) {
      this.finishRulerEdit(true);
      return;
    }
    if (this.rulerDraft) {
      this.rulerDraft = null;
      this.rulerPointerId = null;
      return;
    }
    if (this.plantingMove) {
      this.finishPlantingMove(true);
      return;
    }
    if (this.interaction) {
      this.finishInteraction(true);
      return;
    }
    if (this.plantingDraw && (this.plantingDrag || this.plantingVertices.length > 0)) {
      this.clearPlantingDraft();
      return;
    }
    if (this.isSaving || this.isSavingPlanting) return;
    this.cancelDrawing();
  }

  /**
   * Save the pending draft as a bed. Resolves true when the bed was created. For a circle,
   * `width` is the diameter and `length` is ignored; for a polygon both are ignored.
   */
  async saveBed(name: string, sunlightHours: number, width: number, length: number): Promise<boolean> {
    const draft = this.pending;
    const gardenId = this.garden?.id;
    if (!draft || gardenId === undefined || this.isSaving) return false;
    if (draft.shape.kind === "polygon" && selfIntersects(draft.shape.vertices)) {
      this.saveError = "The edges of this polygon cross. Cancel and draw it again.";
      return false;
    }
    const request: GardenBedRequest = {
      name: name.trim(),
      shapeType: draft.shape.kind,
      geometry: draft.shape.kind === "polygon" ? toGeometry(draft.shape) : draft.shape.kind === "circle" ? { radius: width / 2 } : { width, length },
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
          this.lastSaved.set(bed.id, clonePlacement(bed.placement));
          this.lastSavedDetails.set(bed.id, detailsOf(bed));
          this.history = record(this.history, { kind: "create", bedId: bed.id, bed: cloneBed(bed) });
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

  // ---- planting areas (#184) ----
  /** A world-space screen position as a point in the bed's own coordinates, so rotated beds need no special case. */
  private toBedLocal(bed: GardenBed, pos: Point): Point {
    return worldToLocal(screenToWorld(pos, this.viewport), bed.placement);
  }

  setPlantingCrop(crop: CropOption | null) {
    this.plantingCrop = crop;
    if (!crop) this.cancelPlantingDraw();
  }

  /** Enters planting-draw mode for the selected bed. Needs a crop to be picked first. */
  startPlantingDraw(shape: "rectangle" | "polygon"): boolean {
    if (!this.selectedBed || !this.plantingCrop || this.pending || this.interaction || this.isSavingPlanting) return false;
    this.cancelDrawing();
    this.tool = "select";
    this.plantingDraw = shape;
    this.selectedPlantingId = null;
    this.plantingRefusal = null;
    this.plantingError = null;
    return true;
  }

  /** Leaves planting-draw mode and drops any draft. */
  cancelPlantingDraw() {
    this.plantingDraw = null;
    this.clearPlantingDraft();
  }

  private clearPlantingDraft() {
    this.plantingDrag = null;
    this.plantingPointerId = null;
    this.plantingVertices = [];
    this.plantingCursor = null;
    this.plantingShift = false;
    this.plantingRefusal = null;
    if (this.plantingDraw === "polygon") this.tap = null;
  }

  private beginPlantingGesture(id: number, pos: Point, touch: boolean): boolean {
    const bed = this.selectedBed;
    if (!bed) return false;
    if (this.plantingDraw === "rectangle") {
      const local = this.toBedLocal(bed, pos);
      this.plantingDrag = { start: local, end: local };
      this.plantingPointerId = id;
      this.plantingRefusal = null;
      return true;
    }
    this.tap = { pointerId: id, start: pos, touch, moved: false };
    return !touch;
  }

  /** The rectangle for the drag in progress (null while it is under one snap step). */
  get plantingLiveShape(): PlantingShape | null {
    if (!this.plantingDrag || this.plantingDraw !== "rectangle") return null;
    const bed = this.selectedBed;
    if (!bed) return null;
    const a = snapPlantingPoint(this.plantingDrag.start, bed.placement.shape, this.unitSystem);
    const b = snapPlantingPoint(this.plantingDrag.end, bed.placement.shape, this.unitSystem);
    const width = Math.abs(b.x - a.x);
    const length = Math.abs(b.y - a.y);
    const step = snapStepMetres(this.unitSystem);
    if (width < step - 1e-9 || length < step - 1e-9) return null;
    return { kind: "rectangle", x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, width, length };
  }

  /** Is the draft being dragged inside the bed? The canvas tints it red when not. */
  get plantingLiveValid(): boolean {
    const bed = this.selectedBed;
    const shape = this.plantingLiveShape;
    return !bed || !shape || plantingInsideBed(shape, bed.placement.shape);
  }

  private finishPlantingDrag(cancelled: boolean) {
    const shape = cancelled ? null : this.plantingLiveShape;
    const bed = this.selectedBed;
    this.plantingDrag = null;
    this.plantingPointerId = null;
    if (!shape || !bed) return;
    if (!plantingInsideBed(shape, bed.placement.shape)) {
      this.plantingRefusal = "The planting area must lie inside the bed. Nothing was saved.";
      return;
    }
    this.plantingRefusal = null;
    void this.savePlanting(shape);
  }

  /** The next corner of the polygon area if the pointer were clicked now, with whether it would close it and whether it is allowed. */
  get plantingPolygonPreview(): { point: Point; length: number; closing: boolean; valid: boolean; reason: string | null } | null {
    const bed = this.selectedBed;
    const placed = this.plantingVertices;
    if (!bed || this.plantingDraw !== "polygon" || placed.length === 0 || !this.plantingCursor) return null;
    const last = placed[placed.length - 1];
    const first = placed[0];
    const nearFirst =
      placed.length >= MIN_POLYGON_VERTICES &&
      Math.hypot(this.plantingCursor.x - first.x, this.plantingCursor.y - first.y) * this.viewport.scale <= POLYGON_CLOSE_RADIUS_PX;
    const point = nearFirst
      ? first
      : this.plantingShift
        ? nextPolygonPoint(placed, this.plantingCursor, true, this.unitSystem)
        : snapPlantingPoint(this.plantingCursor, bed.placement.shape, this.unitSystem);
    let reason: string | null = null;
    if (nearFirst) {
      if (!canClose(placed)) reason = "Closing here would make the edges cross.";
      else if (!outlineInsideBed(placed, bed.placement.shape)) reason = "The planting area must lie inside the bed.";
    } else if (!pointInBed(point, bed.placement.shape)) {
      reason = "That corner is outside the bed.";
    } else if (!canAddVertex(placed, point)) {
      reason = placed.length >= MAX_POLYGON_VERTICES ? `A polygon can have at most ${MAX_POLYGON_VERTICES} corners. Press Enter to finish it.` : "That corner would make the edges cross.";
    }
    return { point, length: Math.hypot(point.x - last.x, point.y - last.y), closing: nearFirst, valid: reason === null, reason };
  }

  private plantingTap(local: Point) {
    const bed = this.selectedBed;
    if (!bed) return;
    this.plantingCursor = local;
    if (this.plantingVertices.length === 0) {
      const first = snapPlantingPoint(local, bed.placement.shape, this.unitSystem);
      if (!pointInBed(first, bed.placement.shape)) {
        this.plantingRefusal = "That corner is outside the bed.";
        return;
      }
      this.plantingVertices = [first];
      this.plantingRefusal = null;
      return;
    }
    const preview = this.plantingPolygonPreview;
    if (!preview) return;
    if (!preview.valid) {
      this.plantingRefusal = preview.reason;
    } else if (preview.closing) {
      this.closePlantingPolygon();
    } else {
      this.plantingVertices.push(preview.point);
      this.plantingRefusal = null;
    }
  }

  /** Enter (or clicking the first corner): finishes the polygon area and saves it, unless it leaves the bed. */
  closePlantingPolygon() {
    const bed = this.selectedBed;
    const placed = this.plantingVertices;
    if (!bed || placed.length === 0) return;
    if (placed.length < MIN_POLYGON_VERTICES) {
      this.plantingRefusal = `A polygon needs at least ${MIN_POLYGON_VERTICES} corners.`;
      return;
    }
    if (!canClose(placed)) {
      this.plantingRefusal = "Closing here would make the edges cross.";
      return;
    }
    const shape: PlantingShape = { kind: "polygon", vertices: placed.map((v) => ({ x: v.x, y: v.y })) };
    if (!plantingInsideBed(shape, bed.placement.shape)) {
      this.plantingRefusal = "The planting area must lie inside the bed. Nothing was saved.";
      return;
    }
    this.clearPlantingDraft();
    void this.savePlanting(shape);
  }

  /** Fills the whole selected bed with the picked crop (#195) as one planting area, saved like a drawn one. */
  async fillBed(): Promise<boolean> {
    const bed = this.selectedBed;
    if (!bed || !this.plantingCrop || this.pending || this.interaction || this.isSavingPlanting) return false;
    this.cancelPlantingDraw();
    this.plantingRefusal = null;
    // A circle's corners are already inset from the rim; a rectangle or polygon copies the bed's coordinates, which rounding could push outside.
    return this.savePlanting(fillBedShape(bed.placement.shape), bed.placement.shape.kind !== "circle");
  }

  /** Creates a planting area with the picked crop in the selected bed. Resolves true when it was saved. */
  async savePlanting(shape: PlantingShape, exact = false): Promise<boolean> {
    const bed = this.selectedBed;
    const crop = this.plantingCrop;
    const gardenId = this.garden?.id;
    if (!bed || !crop || gardenId === undefined || this.isSavingPlanting || this.isUndoing) return false;
    if (!plantingInsideBed(shape, bed.placement.shape)) {
      this.plantingRefusal = "The planting area must lie inside the bed. Nothing was saved.";
      return false;
    }
    this.isSavingPlanting = true;
    this.plantingError = null;
    try {
      const created = toPlantingArea(await GardenApi.createPlantingAsync(toNumber(gardenId), bed.id, toPlantingRequest(crop.id, shape, exact)));
      if (!created) throw new Error("The planting area could not be read.");
      runInAction(() => {
        bed.plantings.push(created);
        this.selectedPlantingId = created.id;
        this.history = record(this.history, { kind: "plantingCreate", bedId: bed.id, plantingId: created.id, planting: clonePlanting(created) });
        this.cancelPlantingDraw();
      });
      return true;
    } catch (error) {
      runInAction(() => {
        this.plantingError = getApiErrorMessage(error, "Unable to save the planting area. Please try again.");
      });
      return false;
    } finally {
      runInAction(() => {
        this.isSavingPlanting = false;
      });
    }
  }

  selectPlanting(id: number | null) {
    if (id !== null && !this.selectedBed?.plantings.some((p) => p.id === id)) return;
    this.selectedPlantingId = id;
    if (id !== null) this.selectedVertex = null;
  }

  get selectedPlanting(): PlantingArea | null {
    return this.selectedBed?.plantings.find((p) => p.id === this.selectedPlantingId) ?? null;
  }

  /** Plantings of the selected bed that stick out of it (after the bed was reshaped or moved under them). */
  get plantingsOutsideBed(): PlantingArea[] {
    const bed = this.selectedBed;
    return bed ? bed.plantings.filter((p) => !plantingInsideBed(p.shape, bed.placement.shape)) : [];
  }

  /** Pointer down on a planting area of the selected bed (Select tool): selects it and starts a move. */
  beginPlantingMove(bedId: number, plantingId: number, pointerId: number, pointerType: string, button: number, pos: Point) {
    const bed = this.selectedBed;
    if (!bed || bed.id !== bedId || button !== 0 || this.pending || this.isSpaceDown || this.plantingDraw || this.interaction || this.plantingMove) return;
    if (this.tool !== "select" || this.isSavingPlanting || this.polygonVertices.length > 0) return;
    if (pointerType === "touch" && this.pointers.size > 0) return;
    const planting = bed.plantings.find((p) => p.id === plantingId);
    if (!planting) return;
    this.selectPlanting(plantingId);
    this.plantingRefusal = null;
    this.plantingMove = { bedId, plantingId, pointerId, start: this.toBedLocal(bed, pos), before: clonePlanting(planting) };
  }

  private updatePlantingMove(pos: Point) {
    const move = this.plantingMove;
    const bed = move && this.beds.find((b) => b.id === move.bedId);
    const planting = bed?.plantings.find((p) => p.id === move?.plantingId);
    if (!move || !bed || !planting) return;
    const local = this.toBedLocal(bed, pos);
    const outline = plantingOutline(move.before.shape);
    const bounds = {
      minX: Math.min(...outline.map((p) => p.x)),
      maxX: Math.max(...outline.map((p) => p.x)),
      minY: Math.min(...outline.map((p) => p.y)),
      maxY: Math.max(...outline.map((p) => p.y)),
    };
    const delta = snapPlantingMove({ x: local.x - move.start.x, y: local.y - move.start.y }, bounds, bed.placement.shape, this.unitSystem);
    const next = translatePlanting(move.before.shape, delta.x, delta.y);
    if (plantingInsideBed(next, bed.placement.shape)) {
      planting.shape = next;
      this.plantingRefusal = null;
    } else {
      this.plantingRefusal = "A planting area cannot leave its bed.";
    }
  }

  private finishPlantingMove(cancelled: boolean) {
    const move = this.plantingMove;
    this.plantingMove = null;
    const bed = move && this.beds.find((b) => b.id === move.bedId);
    const planting = bed?.plantings.find((p) => p.id === move?.plantingId);
    if (!move || !bed || !planting) return;
    if (cancelled || samePlantingShape(move.before.shape, planting.shape)) {
      planting.shape = move.before.shape;
      return;
    }
    void this.savePlantingEdit(bed, planting, move.before);
  }

  /** Changes the crop of the selected planting area (optimistic: rolled back when the save fails). */
  async changeSelectedPlantingCrop(crop: CropOption): Promise<boolean> {
    const bed = this.selectedBed;
    const planting = this.selectedPlanting;
    if (!bed || !planting || this.isSavingPlanting || planting.cropTypeId === crop.id) return false;
    const before = clonePlanting(planting);
    planting.cropTypeId = crop.id;
    planting.cropName = crop.name;
    planting.spacingInches = crop.spacingInches;
    return this.savePlantingEdit(bed, planting, before);
  }

  /** Saves a planting that was already changed locally. On failure it goes back to `before`. */
  private async savePlantingEdit(bed: GardenBed, planting: PlantingArea, before: PlantingArea): Promise<boolean> {
    const gardenId = this.garden?.id;
    if (gardenId === undefined) return false;
    this.isSavingPlanting = true;
    this.plantingError = null;
    try {
      const saved = toPlantingArea(
        await GardenApi.updatePlantingAsync(toNumber(gardenId), bed.id, planting.id, toPlantingRequest(planting.cropTypeId, planting.shape)),
      );
      runInAction(() => {
        const after = clonePlanting(saved ?? planting);
        Object.assign(planting, clonePlanting(after));
        this.history = record(this.history, {
          kind: "plantingEdit",
          bedId: bed.id,
          plantingId: planting.id,
          beforePlanting: clonePlanting(before),
          afterPlanting: after,
        });
      });
      return true;
    } catch (error) {
      runInAction(() => {
        Object.assign(planting, clonePlanting(before));
        this.plantingError = getApiErrorMessage(error, "Unable to save the planting area. It was returned to its last saved state.");
      });
      return false;
    } finally {
      runInAction(() => {
        this.isSavingPlanting = false;
      });
    }
  }

  /** Deletes a planting area of the selected bed. It leaves the canvas at once and comes back if the save fails. */
  async deletePlanting(plantingId: number): Promise<boolean> {
    const bed = this.selectedBed;
    const gardenId = this.garden?.id;
    if (!bed || gardenId === undefined || this.isSavingPlanting || this.isUndoing) return false;
    const index = bed.plantings.findIndex((p) => p.id === plantingId);
    if (index < 0) return false;
    const removed = clonePlanting(bed.plantings[index]);
    bed.plantings.splice(index, 1);
    if (this.selectedPlantingId === plantingId) this.selectedPlantingId = null;
    this.isSavingPlanting = true;
    this.plantingError = null;
    try {
      await GardenApi.deletePlantingAsync(toNumber(gardenId), bed.id, plantingId);
      runInAction(() => {
        this.history = record(this.history, { kind: "plantingDelete", bedId: bed.id, plantingId, planting: removed });
      });
      return true;
    } catch (error) {
      runInAction(() => {
        bed.plantings.splice(Math.min(index, bed.plantings.length), 0, removed);
        this.plantingError = getApiErrorMessage(error, "Unable to delete the planting area. Please try again.");
      });
      return false;
    } finally {
      runInAction(() => {
        this.isSavingPlanting = false;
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
    if (this.tool === "polygon" && this.polygonVertices.length > 0 && !input.altKey && !input.ctrlKey && !input.metaKey) {
      if (input.key === "Backspace" && !input.editing) {
        this.removeLastVertex();
        return true;
      }
      if (input.key === "Enter" && !input.typing) {
        this.closePolygon();
        return true;
      }
    }
    if ((input.ctrlKey || input.metaKey) && !input.altKey && !input.editing) {
      const k = input.key.toLowerCase();
      if (k === "c" && !input.shiftKey) return this.copyBed();
      if (k === "v" && !input.shiftKey) {
        if (!this.clipboard) return false;
        void this.pasteBed();
        return true;
      }
      if (k === "z" || k === "y") {
        if (k === "y" && input.metaKey && !input.ctrlKey) return false;
        if (k === "z" && !input.shiftKey) void this.undo();
        else void this.redo();
        return true;
      }
    }
    if (
      input.key === "Delete" && this.selectedPlantingId !== null && !this.plantingDraw && !input.altKey && !input.ctrlKey && !input.metaKey &&
      !input.editing && !input.typing
    ) {
      void this.deletePlanting(this.selectedPlantingId);
      return true;
    }
    if (this.plantingDraw === "polygon" && this.plantingVertices.length > 0 && !input.altKey && !input.ctrlKey && !input.metaKey) {
      if (input.key === "Backspace" && !input.editing) {
        this.plantingVertices.pop();
        this.plantingRefusal = null;
        return true;
      }
      if (input.key === "Enter" && !input.typing) {
        this.closePlantingPolygon();
        return true;
      }
    }
    if (input.key === "Delete" && this.selectedVertex !== null && !input.altKey && !input.ctrlKey && !input.metaKey && !input.editing) {
      this.removeVertex();
      return true;
    }
    if (
      input.key === "Delete" && this.selectedVertex === null && this.selectedBed && !this.plantingDraw && !this.confirmingDelete && !this.isDeleting &&
      !this.pending && !this.interaction && !this.drawing && this.polygonVertices.length === 0 &&
      !input.altKey && !input.ctrlKey && !input.metaKey && !input.editing && !input.typing
    ) {
      this.requestDelete();
      return true;
    }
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
        this.tap = null;
        if (this.drawing || this.rulerDraft) this.cancelDrawing();
        if (this.rulerEdit) this.finishRulerEdit(true);
        if (this.interaction) this.finishInteraction(true);
        if (this.plantingMove) this.finishPlantingMove(true);
        this.clearPlantingDraft();
        this.startPinch();
        return true;
      }
      if (this.interaction?.pointerId === id || this.rulerEdit?.pointerId === id || this.plantingMove?.pointerId === id) return true;
      if (this.plantingDraw && this.selectedBed && !this.pending && !this.isSpaceDown && this.pointers.size === 1) {
        return this.beginPlantingGesture(id, pos, true);
      }
      if (this.tool === "polygon" && !this.pending && !this.isSpaceDown && this.pointers.size === 1) {
        this.deselectOnEmptyPress();
        this.tap = { pointerId: id, start: pos, touch: true, moved: false };
        return false;
      }
      // A single finger draws rectangles and circles like a mouse or pen; anything else is left to the page.
      if (this.tool === "rectangle" || this.tool === "circle" || this.tool === "ruler") return this.beginDraw(id, pos);
      return false;
    }
    if (this.interaction?.pointerId === id || this.rulerEdit?.pointerId === id || this.plantingMove?.pointerId === id) return true;
    if (button === 1 || (button === 0 && this.isSpaceDown)) {
      this.panPointerId = id;
      this.isPanning = true;
      return true;
    }
    if (button === 0 && this.plantingDraw && this.selectedBed && !this.pending && this.pointers.size === 1) {
      return this.beginPlantingGesture(id, pos, false);
    }
    if (button === 0 && this.tool === "polygon" && !this.pending && this.pointers.size === 1) {
      this.deselectOnEmptyPress();
      this.tap = { pointerId: id, start: pos, touch: false, moved: false };
      return true;
    }
    if (button === 0) return this.beginDraw(id, pos);
    return false;
  }

  /**
   * A press on empty canvas with a draw tool clears the selection. The canvas captures that pointer, so the background's
   * own click (which clears it with the Select tool) never fires. Presses on a bed or handle never get here: they start an interaction first.
   */
  private deselectOnEmptyPress() {
    if (this.selectedBedId !== null) this.selectBed(null);
  }

  private beginDraw(id: number, pos: Point): boolean {
    if (this.tool === "ruler") return this.beginRuler(id, pos);
    if (this.tool === "select" || this.tool === "polygon" || this.pending || this.pointers.size !== 1) return false;
    this.deselectOnEmptyPress();
    const world = screenToWorld(pos, this.viewport);
    this.drawing = { start: world, end: world };
    this.drawPointerId = id;
    return true;
  }

  pointerMove(id: number, pos: Point, shift = false) {
    if (this.tool === "polygon" && !this.pending && this.polygonVertices.length > 0) {
      this.polygonCursor = screenToWorld(pos, this.viewport);
      this.polygonShift = shift;
    } else {
      this.polygonShift = shift;
    }
    if (this.plantingDraw === "polygon" && this.plantingVertices.length > 0 && this.selectedBed) {
      this.plantingCursor = this.toBedLocal(this.selectedBed, pos);
      this.plantingShift = shift;
    }
    if (this.tap?.pointerId === id && Math.hypot(pos.x - this.tap.start.x, pos.y - this.tap.start.y) > TAP_SLOP_PX) {
      this.tap.moved = true;
    }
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
    } else if (this.plantingMove?.pointerId === id) {
      this.updatePlantingMove(pos);
    } else if (this.plantingPointerId === id && this.plantingDrag && this.selectedBed) {
      this.plantingDrag = { start: this.plantingDrag.start, end: this.toBedLocal(this.selectedBed, pos) };
    } else if (this.rulerEdit?.pointerId === id) {
      this.updateRulerEdit(pos, shift);
    } else if (this.rulerPointerId === id && this.rulerDraft) {
      const end = screenToWorld(pos, this.viewport);
      this.rulerDraft = { ...this.rulerDraft, end: shift ? lockAngle(this.rulerDraft.start, end) : end };
    } else if (this.drawPointerId === id && this.drawing) {
      this.drawing = { start: this.drawing.start, end: screenToWorld(pos, this.viewport) };
    } else if (this.panPointerId === id) {
      this.viewport = panBy(this.viewport, pos.x - prev.x, pos.y - prev.y);
    }
  }

  pointerUp(id: number, cancelled = false) {
    this.pointers.delete(id);
    const tap = this.tap;
    if (tap?.pointerId === id) {
      this.tap = null;
      if (!cancelled && !tap.moved && this.plantingDraw === "polygon" && this.selectedBed && !this.pending) {
        this.plantingTap(this.toBedLocal(this.selectedBed, tap.start));
        if (tap.touch) this.plantingCursor = null;
      } else if (!cancelled && !tap.moved && this.tool === "polygon" && !this.pending) {
        this.polygonTap(screenToWorld(tap.start, this.viewport));
        // A finger leaves no hover position behind, so the live edge would sit on the corner just placed.
        if (tap.touch) this.polygonCursor = null;
      }
    }
    if (this.interaction?.pointerId === id) this.finishInteraction(cancelled);
    if (this.rulerEdit?.pointerId === id) this.finishRulerEdit(cancelled);
    if (this.plantingMove?.pointerId === id) this.finishPlantingMove(cancelled);
    if (this.plantingPointerId === id) this.finishPlantingDrag(cancelled);
    if (this.drawPointerId === id) {
      const draft = cancelled ? null : this.liveDraft;
      this.drawing = null;
      this.drawPointerId = null;
      if (draft) this.pending = draft;
    }
    if (this.rulerPointerId === id) {
      const draft = this.rulerDraft;
      this.rulerDraft = null;
      this.rulerPointerId = null;
      if (draft && !cancelled && rulerLength(draft.start, draft.end) * this.viewport.scale >= RULER_MIN_PX) {
        this.rulers.push({ id: this.nextRulerId++, start: draft.start, end: draft.end });
      }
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
    return this.isPanning || this.pinch !== null || this.drawing !== null || this.rulerDraft !== null || this.rulerEdit !== null || this.interaction !== null || this.plantingDrag !== null || this.plantingMove !== null;
  }
}
