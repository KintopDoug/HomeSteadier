import { observer } from "mobx-react-lite";
import { worldToScreen, type Point, type Viewport } from "../../garden/gardenGeometry";
import { rulerLength, rulerTicks, tickPlan, uprightAngleDeg } from "../../garden/ruler";
import { formatLength, type UnitSystem } from "../../garden/units";
import type { GardenViewModel } from "../../viewModels/GardenViewModel";

const COLOR = "#c2185b";
const CAP_PX = 7;
const MINOR_TICK_PX = 4;
const MAJOR_TICK_PX = 9;

/** One ruler in screen space: line, end caps, graduated ticks and a length label. Sizes are in px at every zoom. */
const RulerShape = observer(({
  id,
  start,
  end,
  viewport,
  system,
  preview = false,
  snapped = false,
  onRemove,
}: {
  id: string | number;
  start: Point;
  end: Point;
  viewport: Viewport;
  system: UnitSystem;
  preview?: boolean;
  snapped?: boolean;
  onRemove?: () => void;
}) => {
  const a = worldToScreen(start, viewport);
  const b = worldToScreen(end, viewport);
  const length = rulerLength(start, end);
  const px = Math.hypot(b.x - a.x, b.y - a.y);
  const ux = px === 0 ? 1 : (b.x - a.x) / px;
  const uy = px === 0 ? 0 : (b.y - a.y) / px;
  const nx = -uy;
  const ny = ux;
  const ticks = rulerTicks(length, tickPlan(viewport.scale, system));
  const stroke = { stroke: COLOR, strokeWidth: 2 };
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const angle = uprightAngleDeg(a, b);
  const label = formatLength(length, system);
  // The label sits on the side of the line that faces up on screen after the text is turned upright.
  const cap = (p: Point) => `M${p.x + nx * CAP_PX} ${p.y + ny * CAP_PX}L${p.x - nx * CAP_PX} ${p.y - ny * CAP_PX}`;
  const tickPath = ticks
    .map((t) => {
      const p = { x: a.x + ux * t.at * viewport.scale, y: a.y + uy * t.at * viewport.scale };
      const h = t.major ? MAJOR_TICK_PX : MINOR_TICK_PX;
      return `M${p.x} ${p.y}L${p.x + nx * h} ${p.y + ny * h}`;
    })
    .join("");
  return (
    <g data-testid={preview ? "ruler-preview" : `ruler-${id}`} pointerEvents="none">
      <path d={`M${a.x} ${a.y}L${b.x} ${b.y}`} {...stroke} strokeDasharray={preview ? "6 4" : undefined} fill="none" />
      <path d={cap(a) + cap(b)} {...stroke} fill="none" />
      <path d={tickPath} stroke={COLOR} strokeWidth={1} fill="none" />
      {snapped && <circle data-testid="ruler-snap-marker" cx={a.x} cy={a.y} r={6} fill="none" stroke={COLOR} strokeWidth={2} />}
      <g transform={`translate(${mid.x} ${mid.y}) rotate(${angle})`}>
        <text
          data-testid={preview ? "ruler-preview-length" : `ruler-length-${id}`}
          y={-MAJOR_TICK_PX - 6}
          textAnchor="middle"
          fontSize={13}
          fontWeight={600}
          fill={COLOR}
          stroke="#f4f1e8"
          strokeWidth={3}
          paintOrder="stroke"
        >
          {label}
        </text>
        {onRemove && (
          <g
            role="button"
            aria-label="Remove ruler"
            data-testid={`ruler-remove-${id}`}
            transform={`translate(${Math.max(24, label.length * 4 + 14)} ${-MAJOR_TICK_PX - 11})`}
            style={{ cursor: "pointer" }}
            pointerEvents="all"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
          >
            <circle r={8} fill="#fff" stroke={COLOR} strokeWidth={1.5} />
            <path d="M-3 -3L3 3M3 -3L-3 3" stroke={COLOR} strokeWidth={1.5} />
          </g>
        )}
      </g>
    </g>
  );
});

/** Every ruler, and the one being dragged out, drawn above beds, grids and dimension labels. */
export const Rulers = observer(({ viewModel, system }: { viewModel: GardenViewModel; system: UnitSystem }) => (
  <g data-testid="rulers">
    {viewModel.rulers.map((r) => (
      <RulerShape
        key={r.id}
        id={r.id}
        start={r.start}
        end={r.end}
        viewport={viewModel.viewport}
        system={system}
        onRemove={() => viewModel.removeRuler(r.id)}
      />
    ))}
    {viewModel.rulerDraft && (
      <RulerShape
        id="draft"
        start={viewModel.rulerDraft.start}
        end={viewModel.rulerDraft.end}
        viewport={viewModel.viewport}
        system={system}
        preview
        snapped={viewModel.rulerDraft.snapped}
      />
    )}
  </g>
));
