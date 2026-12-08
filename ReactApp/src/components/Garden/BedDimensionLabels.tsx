import { dimensionLabels, shapeArea } from "../../garden/dimensionLabels";
import type { BedPlacement, Viewport } from "../../garden/gardenGeometry";
import { worldToScreen } from "../../garden/gardenGeometry";
import { formatArea, type UnitSystem } from "../../garden/units";

const COLOR = "#1f2a12";

/**
 * Screen-space dimension labels for one bed (fixed pixel size at every zoom). Pass `showArea` and `showPolygonEdges` for the selected bed (polygon edge labels are selected-only).
 */
export const BedDimensionLabels = ({
  id,
  placement,
  viewport,
  system,
  showArea = false,
  showPolygonEdges = false,
}: {
  id: string | number;
  placement: BedPlacement;
  viewport: Viewport;
  system: UnitSystem;
  showArea?: boolean;
  showPolygonEdges?: boolean;
}) => {
  const labels = dimensionLabels(placement, viewport, system, showPolygonEdges);
  const centre = worldToScreen(placement.position, viewport);
  return (
    <g data-testid={`bed-dimensions-${id}`} pointerEvents="none">
      {labels.map((l) => (
        <g key={l.key}>
          {l.line && (
            <path
              d={`M${l.line.a.x} ${l.line.a.y}L${l.line.b.x} ${l.line.b.y}M${l.line.tickA[0].x} ${l.line.tickA[0].y}L${l.line.tickA[1].x} ${l.line.tickA[1].y}M${l.line.tickB[0].x} ${l.line.tickB[0].y}L${l.line.tickB[1].x} ${l.line.tickB[1].y}`}
              stroke={COLOR}
              strokeWidth={1}
              fill="none"
            />
          )}
          <text
            data-testid={`bed-dimension-${id}-${l.key}`}
            transform={`translate(${l.at.x} ${l.at.y}) rotate(${l.angleDeg})`}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={12}
            fill={COLOR}
            stroke="#f4f1e8"
            strokeWidth={3}
            paintOrder="stroke"
          >
            {l.text}
          </text>
        </g>
      ))}
      {showArea && (
        <text
          data-testid={`bed-area-${id}`}
          x={centre.x}
          y={centre.y + 16}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={12}
          fill={COLOR}
          stroke="#f4f1e8"
          strokeWidth={3}
          paintOrder="stroke"
        >
          {formatArea(shapeArea(placement.shape), system)}
        </text>
      )}
    </g>
  );
};
