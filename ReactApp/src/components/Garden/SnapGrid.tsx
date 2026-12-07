import type { BedShape } from "../../garden/gardenGeometry";
import type { Viewport } from "../../garden/gardenGeometry";
import { snapGridLines } from "../../garden/snapGrid";
import type { UnitSystem } from "../../garden/units";

export interface SnapGridShape {
  shape: BedShape;
  position: { x: number; y: number };
  rotationDeg: number;
}

const MASK_ID = "snap-grid-mask";
const MINOR_COLOR = "#8a8470";
const MAJOR_COLOR = "#6f6a58";

const lines = (xs: number[], ys: number[], width: number, height: number) =>
  [...xs.map((x) => `M${x} 0V${height}`), ...ys.map((y) => `M0 ${y}H${width}`)].join("");

/** Black stand-in for a bed in the mask: covers its fill and its widest outline so no grid shows through. */
const MaskShape = ({ shape, position, rotationDeg }: SnapGridShape) => {
  const common = { fill: "#000", stroke: "#000", strokeWidth: 6, vectorEffect: "non-scaling-stroke" as const };
  return (
    <g transform={`translate(${position.x} ${position.y}) rotate(${rotationDeg})`}>
      {shape.kind === "rectangle" ? (
        <rect x={-shape.width / 2} y={-shape.length / 2} width={shape.width} height={shape.length} {...common} />
      ) : shape.kind === "circle" ? (
        <circle r={shape.radius} {...common} />
      ) : (
        <polygon points={shape.vertices.map((v) => `${v.x},${v.y}`).join(" ")} {...common} />
      )}
    </g>
  );
};

/**
 * Snap grid: thin lines at every snap position (or every nth when zoomed out), drawn in screen space so their width
 * is constant. Sits under everything; a mask hides it inside bed and draft outlines so shape colours are unchanged.
 */
export const SnapGrid = ({
  viewport,
  width,
  height,
  system,
  shapes,
}: {
  viewport: Viewport;
  width: number;
  height: number;
  system: UnitSystem;
  shapes: SnapGridShape[];
}) => {
  const g = snapGridLines(viewport, width, height, system);
  return (
    <g data-testid="snap-grid" pointerEvents="none" aria-hidden="true">
      <defs>
        <mask id={MASK_ID} maskUnits="userSpaceOnUse" x={0} y={0} width={width} height={height}>
          <rect x={0} y={0} width={width} height={height} fill="#fff" />
          <g transform={`translate(${viewport.offsetX} ${viewport.offsetY}) scale(${viewport.scale})`}>
            {shapes.map((s, i) => (
              <MaskShape key={i} {...s} />
            ))}
          </g>
        </mask>
      </defs>
      <g mask={`url(#${MASK_ID})`} fill="none" strokeWidth={1}>
        <path d={lines(g.minorX, g.minorY, width, height)} stroke={MINOR_COLOR} strokeOpacity={0.22} />
        <path d={lines(g.majorX, g.majorY, width, height)} stroke={MAJOR_COLOR} strokeOpacity={0.4} />
      </g>
    </g>
  );
};
