import { observer } from "mobx-react-lite";
import { worldToScreen, type Point } from "../../garden/gardenGeometry";
import { formatLength } from "../../garden/units";
import { POLYGON_CLOSE_RADIUS_PX, type GardenViewModel } from "../../viewModels/GardenViewModel";

const FILL = "#6b7f4b";
const STROKE = "#3f4d2b";
const REFUSED = "#c62828";

/** Screen-space drawing aids for the Polygon tool: the outline so far, the edge being drawn with its length, and a refusal cue. */
export const PolygonDraftOverlay = observer(({ viewModel }: { viewModel: GardenViewModel }) => {
  const { viewport, polygonVertices, polygonPreview: preview } = viewModel;
  if (polygonVertices.length === 0) return null;
  const placed = polygonVertices.map((p) => worldToScreen(p, viewport));
  const pts = (list: Point[]) => list.map((p) => `${p.x},${p.y}`).join(" ");
  const next = preview ? worldToScreen(preview.point, viewport) : null;
  const last = placed[placed.length - 1];
  const colour = preview && !preview.valid ? REFUSED : STROKE;
  const showEdge = next && preview && preview.length > 0;
  return (
    <g data-testid="polygon-draft" data-refused={preview ? !preview.valid : false} pointerEvents="none">
      {placed.length >= 3 && <polygon points={pts(placed)} fill={FILL} fillOpacity={0.2} stroke="none" />}
      <polyline points={pts(placed)} fill="none" stroke={STROKE} strokeWidth={2} />
      {showEdge && (
        <>
          <line x1={last.x} y1={last.y} x2={next.x} y2={next.y} stroke={colour} strokeWidth={2} strokeDasharray="6 4" />
          <text
            data-testid="polygon-edge-length"
            x={(last.x + next.x) / 2}
            y={(last.y + next.y) / 2 - 8}
            textAnchor="middle"
            fontSize={13}
            fill={preview.valid ? "#1f2a12" : REFUSED}
          >
            {formatLength(preview.length, viewModel.unitSystem)}
          </text>
        </>
      )}
      {placed.map((p, i) => (
        <circle
          key={i}
          cx={p.x}
          cy={p.y}
          r={i === 0 && placed.length >= 3 ? POLYGON_CLOSE_RADIUS_PX / 2 + 1 : 4}
          fill={i === 0 ? "#fff" : STROKE}
          stroke={STROKE}
          strokeWidth={2}
        />
      ))}
      {preview && !preview.valid && next && <circle cx={next.x} cy={next.y} r={7} fill="none" stroke={REFUSED} strokeWidth={3} data-testid="polygon-refused" />}
    </g>
  );
});
