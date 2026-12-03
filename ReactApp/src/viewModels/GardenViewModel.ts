import { makeAutoObservable, runInAction } from "mobx";
import { GardenApi } from "../api/GardenApi";
import { UsersApi } from "../api/UsersApi";
import { session } from "../stores/SessionStore";
import { normalizeUnitSystem, type UnitSystem } from "../garden/units";
import { getApiErrorMessage } from "../api/apiErrors";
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
  type Viewport,
} from "../garden/gardenGeometry";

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

  private unitSaveCounter = 0;
  private hasFitted = false;
  private pointers = new Map<number, Point>();
  private pinch: { distance: number; center: Point } | null = null;
  private panPointerId: number | null = null;

  constructor(farmId: string | number | undefined) {
    this.farmId = farmId === undefined ? undefined : Number(farmId);
    makeAutoObservable(this, {}, { autoBind: true });
  }

  /** The user's saved unit system (imperial until they choose otherwise). */
  get unitSystem(): UnitSystem {
    return normalizeUnitSystem(session.user?.unitSystem);
  }

  /** Switches units at once and saves in the background; on failure shows an error and reverts. */
  async setUnitSystem(next: UnitSystem) {
    const previous = this.unitSystem;
    if (next === previous) return;
    const request = ++this.unitSaveCounter;
    session.setUnitSystem(next);
    try {
      await UsersApi.updateUnitSystemAsync({ unitSystem: next });
    } catch (error) {
      runInAction(() => {
        // A newer toggle supersedes this one; only the latest save may revert.
        if (request !== this.unitSaveCounter) return;
        session.setUnitSystem(previous);
        this.errorMessage = getApiErrorMessage(error, "Unable to save your unit preference. Please try again.");
      });
    }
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
    } else if (this.panPointerId === id) {
      this.viewport = panBy(this.viewport, pos.x - prev.x, pos.y - prev.y);
    }
  }

  pointerUp(id: number) {
    this.pointers.delete(id);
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
    return this.isPanning || this.pinch !== null;
  }
}
