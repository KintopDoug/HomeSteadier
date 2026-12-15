import { observer } from "mobx-react-lite";
import { ShapeElement } from "./PlantingShapeElement";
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
  return (
    <g data-testid={`bed-plantings-${bed.id}`}>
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
