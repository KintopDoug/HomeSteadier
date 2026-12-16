import { useMemo } from "react";
import { observer } from "mobx-react-lite";
import { ShapeElement } from "./PlantingShapeElement";
import { layoutPlants } from "../../garden/plantLayout";
import { cropColour, cropSpriteId, MAX_SPRITES, MIN_SPRITE_PX } from "../../garden/cropSprites";
import type { Point } from "../../garden/gardenGeometry";
import type { GardenBed, GardenViewModel } from "../../viewModels/GardenViewModel";

const FILL = "#8fae4a";
const STROKE = "#3f4d2b";
const SELECTED = "#d9a441";
const REFUSED = "#c62828";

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
  const crops = [...new Set(plants.map((p) => p.cropId))];
  const clipId = `bed-plant-clip-${bed.id}`;
  const bedShape = bed.placement.shape;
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
        {crops.map((c) => (
          <g key={c} id={cropSpriteId(bed.id, c)}>
            <circle r={0.5} fill={cropColour(c)} fillOpacity={0.85} stroke="#1f2a12" strokeWidth={1} vectorEffect="non-scaling-stroke" />
            <ellipse cx={0.12} cy={-0.12} rx={0.18} ry={0.1} transform="rotate(-45 0.12 -0.12)" fill="#ffffff" fillOpacity={0.45} />
          </g>
        ))}
      </defs>
      {bed.plantings.map((p) => {
        const selected = selectedBed && p.id === viewModel.selectedPlantingId;
        return (
          <ShapeElement
            key={p.id}
            shape={p.shape}
            testId={`planting-${p.id}`}
            colour={selected ? SELECTED : STROKE}
            fill={FILL}
            dashed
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
          {plants.map((p, i) => (
            <use key={i} href={`#${cropSpriteId(bed.id, p.cropId)}`} transform={`translate(${p.x} ${p.y}) scale(${p.diameter})`} />
          ))}
        </g>
      )}
      {tinted && plants.length > 0 && (
        <g data-testid={`bed-plants-tinted-${bed.id}`} data-plant-count={plants.length} clipPath={`url(#${clipId})`} pointerEvents="none">
          {bed.plantings.map((p) => (
            <ShapeElement key={p.id} shape={p.shape} colour="none" fill={cropColour(p.cropTypeId)} dashed={false} />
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
