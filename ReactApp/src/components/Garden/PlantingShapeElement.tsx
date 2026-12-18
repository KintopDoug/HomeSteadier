import type { PlantingShape } from "../../garden/planting";

const points = (list: { x: number; y: number }[]) => list.map((p) => `${p.x},${p.y}`).join(" ");

/** A planting shape as an SVG element in bed-local coordinates (the bed's group already translates and rotates). */
export const ShapeElement = ({ shape, testId, colour, fill, dashed, onPointerDown, fillOpacity = 0.35, strokeWidth = 2 }: {
  shape: PlantingShape;
  testId?: string;
  colour: string;
  fill: string;
  dashed: boolean;
  fillOpacity?: number;
  strokeWidth?: number;
  onPointerDown?: (e: React.PointerEvent) => void;
}) => {
  const common = {
    "data-testid": testId,
    fill,
    fillOpacity,
    stroke: colour,
    strokeWidth,
    strokeDasharray: dashed ? "6 4" : undefined,
    vectorEffect: "non-scaling-stroke" as const,
    onPointerDown,
    style: { cursor: onPointerDown ? "move" : undefined },
    pointerEvents: onPointerDown ? ("all" as const) : ("none" as const),
  };
  return shape.kind === "rectangle" ? (
    <rect {...common} x={shape.x - shape.width / 2} y={shape.y - shape.length / 2} width={shape.width} height={shape.length} />
  ) : (
    <polygon {...common} points={points(shape.vertices)} />
  );
};

