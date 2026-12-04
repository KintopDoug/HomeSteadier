import type { GardenBed } from "../../viewModels/GardenViewModel";
import { gridLines, localBounds } from "../../garden/bedGrid";
import { gridSizeMetres, type UnitSystem } from "../../garden/units";

/**
 * Grid inside one bed, drawn in the bed's local space (so it rotates with the bed), anchored at the top-left of the
 * bed's bounding box and clipped to its shape. Strokes are non-scaling, so they stay thin at any zoom.
 */
export const BedGrid = ({ bed, system }: { bed: GardenBed; system: UnitSystem }) => {
  const { shape } = bed.placement;
  const bounds = localBounds(shape);
  const { xs, ys } = gridLines(bounds, gridSizeMetres(system));
  if (xs.length === 0 && ys.length === 0) return null;
  const clipId = `bed-grid-clip-${bed.id}`;
  const clipShape =
    shape.kind === "rectangle" ? (
      <rect x={-shape.width / 2} y={-shape.length / 2} width={shape.width} height={shape.length} />
    ) : shape.kind === "circle" ? (
      <circle r={shape.radius} />
    ) : (
      <polygon points={shape.vertices.map((v) => `${v.x},${v.y}`).join(" ")} />
    );
  const line = { stroke: "#1f2a12", strokeOpacity: 0.35, strokeWidth: 1, vectorEffect: "non-scaling-stroke" as const };
  return (
    <g data-testid={`bed-grid-${bed.id}`} pointerEvents="none">
      <clipPath id={clipId}>{clipShape}</clipPath>
      <g clipPath={`url(#${clipId})`}>
        {xs.map((x) => (
          <line key={`x${x}`} x1={x} y1={bounds.minY} x2={x} y2={bounds.maxY} {...line} />
        ))}
        {ys.map((y) => (
          <line key={`y${y}`} x1={bounds.minX} y1={y} x2={bounds.maxX} y2={y} {...line} />
        ))}
      </g>
    </g>
  );
};
