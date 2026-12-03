import { makeAutoObservable, runInAction } from "mobx";
import { GardenApi } from "../api/GardenApi";
import { getApiErrorMessage } from "../api/apiErrors";
import type { GardenBedRequest } from "../models/request/GardenBedRequest";
import type { GardenBedResponse } from "../models/response/GardenBedResponse";
import type { GardenResponse } from "../models/response/GardenResponse";
import {
  bedBounds,
  fitBounds,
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
import type { UnitSystem } from "../garden/units";
import { session } from "../stores/SessionStore";

export interface GardenBed {
  id: number;
  name: string;
  placement: BedPlacement;
}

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
    placement: {
      shape,
      position: { x: toNumber(bed.positionX), y: toNumber(bed.positionY) },
      rotationDeg: toNumber(bed.rotationDeg),
    },
  };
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
    if (this.isSaving) return;
    this.cancelDrawing();
  }

  /** Save the pending draft as a bed. Resolves true when the bed was created. */
  async saveBed(name: string, sunlightHours: number, width: number, length: number): Promise<boolean> {
    const draft = this.pending;
    const gardenId = this.garden?.id;
    if (!draft || draft.shape.kind !== "rectangle" || gardenId === undefined || this.isSaving) return false;
    const request: GardenBedRequest = {
      name: name.trim(),
      shapeType: "rectangle",
      geometry: { width, length },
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

  // ---- pointer gestures ----
  /** Returns true when the gesture is a pan/pinch the canvas has taken over (so callers capture the pointer). */
  pointerDown(id: number, pointerType: string, button: number, pos: Point): boolean {
    this.pointers.set(id, pos);
    if (pointerType === "touch") {
      if (this.pointers.size === 2) {
        if (this.drawing) this.cancelDrawing();
        this.startPinch();
        return true;
      }
      return false;
    }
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

  pointerMove(id: number, pos: Point) {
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
    } else if (this.drawPointerId === id && this.drawing) {
      this.drawing = { start: this.drawing.start, end: screenToWorld(pos, this.viewport) };
    } else if (this.panPointerId === id) {
      this.viewport = panBy(this.viewport, pos.x - prev.x, pos.y - prev.y);
    }
  }

  pointerUp(id: number, cancelled = false) {
    this.pointers.delete(id);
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
    return this.isPanning || this.pinch !== null || this.drawing !== null;
  }
}
