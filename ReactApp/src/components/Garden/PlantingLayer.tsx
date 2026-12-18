import { useMemo } from "react";
import { observer } from "mobx-react-lite";
import { ShapeElement } from "./PlantingShapeElement";
import { layoutPlants } from "../../garden/plantLayout";
import { cropColour, cropSymbolId, MAX_SPRITES, MIN_SPRITE_PX } from "../../garden/cropSprites";
import type { Point } from "../../garden/gardenGeometry";
import type { GardenBed, GardenViewModel } from "../../viewModels/GardenViewModel";
import { PLANT_SHADOW } from "./GardenTextures";

const FILL = "#c9a77a";
const STROKE = "#f4ead2";
const SELECTED = "#f2b94b";
const REFUSED = "#e53935";

/** Deterministic 0..1 noise from a plant's position, so a plant keeps its look between renders. */
const noise = (x: number, y: number, k: number) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
/** Prototype: plants are turned up to this many degrees either way and scaled within this range, so rows look grown, not stamped. */
const JITTER_DEG = 40;
const SCALE_RANGE = [0.86, 1.04] as const;

const points = (list: Point[]) => list.map((p) => `${p.x},${p.y}`).join(" ");

/**
 * A bed's planting areas (#184), drawn inside the bed's own group so a rotated bed rotates them too: a tinted, dashed outline
 * each. On the selected bed it also draws the area being dragged or clicked out, red when it would leave the bed.
 */
export const PlantingLayer = observer(({ viewModel, bed, localPoint }: { viewModel: GardenViewModel; bed: GardenBed; localPoint: (e: React.MouseEvent) => Point }) => {
  const selectedBed = bed.id === viewModel.selectedBedId;
  const live = selectedBed ? viewModel.plantingLiveShape : null;
  const preview = selectedBed ? viewModel.plantingPolygonPreview : null;
  const placed = selectedBed && viewModel.plantingDraw === "polygon" ? viewModel.plantingVertices : [];
  const px = 1 / viewModel.viewport.scale;
  // Memoised on the areas' values, so unrelated re-renders (zoom, pan) do not lay the plants out again.
  const key = JSON.stringify([bed.placement.shape, bed.plantings.map((p) => [p.id, p.cropTypeId, p.spacingInches, p.shape])]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const plants = useMemo(() => layoutPlants(bed.plantings, bed.placement.shape), [key]);
  const smallest = plants.reduce((m, p) => Math.min(m, p.diameter), Infinity);
  const tinted = plants.length > MAX_SPRITES || smallest * viewModel.viewport.scale < MIN_SPRITE_PX;
  const cropNames = new Map(bed.plantings.map((p) => [p.cropTypeId, p.cropName]));
  const clipId = `bed-plant-clip-${bed.id}`;
  const bedShape = bed.placement.shape;
  // Shadows fall down-right on screen, so turn the offset back by the bed's rotation.
  const th = (-bed.placement.rotationDeg * Math.PI) / 180;
  const shadowDir = { x: 0.12 * Math.cos(th) - 0.16 * Math.sin(th), y: 0.12 * Math.sin(th) + 0.16 * Math.cos(th) };
  return (
    <g data-testid={`bed-plantings-${bed.id}`}>
      <defs>
        <clipPath id={clipId}>
          {bedShape.kind === "rectangle" ? (
            <rect x={-bedShape.width / 2} y={-bedShape.length / 2} width={bedShape.width} height={bedShape.length} />
          ) : bedShape.kind === "circle" ? (
            <circle r={bedShape.radius} />
          ) : (
            <polygon points={points(bedShape.vertices)} />
          )}
        </clipPath>
      </defs>
      {bed.plantings.map((p) => {
        const selected = selectedBed && p.id === viewModel.selectedPlantingId;
        return (
          <ShapeElement
            key={p.id}
            shape={p.shape}
            testId={`planting-${p.id}`}
            colour={selected ? SELECTED : cropColour(p.cropTypeId)}
            fill={cropColour(p.cropTypeId)}
            fillOpacity={0.14}
            strokeWidth={selected ? 2.5 : 1.25}
            dashed={selected}
            onPointerDown={
              selectedBed && !viewModel.plantingDraw
                ? (e) => viewModel.beginPlantingMove(bed.id, p.id, e.pointerId, e.pointerType, e.button, localPoint(e))
                : undefined
            }
          />
        );
      })}
      {!tinted && plants.length > 0 && (
        <g data-testid={`bed-plants-${bed.id}`} data-plant-count={plants.length} clipPath={`url(#${clipId})`} pointerEvents="none">
          <g data-plant-shadows="">
            {plants.map((p, i) => (
              <circle key={i} cx={p.x + shadowDir.x * p.diameter} cy={p.y + shadowDir.y * p.diameter} r={p.diameter * 0.52} fill={`url(#${PLANT_SHADOW})`} />
            ))}
          </g>
          {plants.map((p, i) => {
            const turn = (noise(p.x, p.y, 1) * 2 - 1) * JITTER_DEG;
            const size = SCALE_RANGE[0] + noise(p.x, p.y, 2) * (SCALE_RANGE[1] - SCALE_RANGE[0]);
            return (
              <use
                key={i}
                href={`#${cropSymbolId(cropNames.get(p.cropId))}`}
                transform={`translate(${p.x} ${p.y}) rotate(${turn.toFixed(1)}) scale(${(p.diameter * size) / 100})`}
              />
            );
          })}
        </g>
      )}
      {tinted && plants.length > 0 && (
        <g data-testid={`bed-plants-tinted-${bed.id}`} data-plant-count={plants.length} clipPath={`url(#${clipId})`} pointerEvents="none">
          {bed.plantings.map((p) => (
            <ShapeElement key={p.id} shape={p.shape} colour="none" fill={cropColour(p.cropTypeId)} fillOpacity={0.55} dashed={false} />
          ))}
        </g>
      )}
      {live && (
        <ShapeElement shape={live} testId="planting-draft-preview" colour={viewModel.plantingLiveValid ? STROKE : REFUSED} fill={viewModel.plantingLiveValid ? FILL : REFUSED} dashed />
      )}
      {placed.length > 0 && (
        <g data-testid="planting-polygon-draft" data-refused={preview ? !preview.valid : false} pointerEvents="none">
          {placed.length >= 3 && <polygon points={points(placed)} fill={FILL} fillOpacity={0.2} stroke="none" />}
          <polyline points={points(preview && preview.valid ? [...placed, preview.point] : placed)} fill="none" stroke={STROKE} strokeWidth={2} vectorEffect="non-scaling-stroke" />
          {preview && !preview.valid && (
            <circle cx={preview.point.x} cy={preview.point.y} r={7 * px} fill="none" stroke={REFUSED} strokeWidth={3} vectorEffect="non-scaling-stroke" />
          )}
          {placed.map((v, i) => (
            <circle key={i} cx={v.x} cy={v.y} r={(i === 0 && placed.length >= 3 ? 6 : 4) * px} fill={i === 0 ? "#fff" : STROKE} stroke={STROKE} strokeWidth={2} vectorEffect="non-scaling-stroke" />
          ))}
        </g>
      )}
    </g>
  );
});
