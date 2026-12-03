import type { GardenBed } from "../../viewModels/GardenViewModel";

const SELECTED_COLOR = "#d9a441";
const BED_FILL = "#6b7f4b";
const BED_STROKE = "#3f4d2b";
const OVERLAP_COLOR = "#c62828";

export const BedShapeElement = ({ bed, selected, overlapping = false }: { bed: GardenBed; selected: boolean; overlapping?: boolean }) => {
  const { shape } = bed.placement;
  const common = {
    fill: overlapping ? OVERLAP_COLOR : BED_FILL,
    fillOpacity: selected ? 0.85 : 0.65,
    stroke: overlapping ? OVERLAP_COLOR : selected ? SELECTED_COLOR : BED_STROKE,
    strokeWidth: selected ? 4 : 2,
    vectorEffect: "non-scaling-stroke" as const,
  };
  switch (shape.kind) {
    case "rectangle":
      return <rect x={-shape.width / 2} y={-shape.length / 2} width={shape.width} height={shape.length} {...common} />;
    case "circle":
      return <circle r={shape.radius} {...common} />;
    case "polygon":
      return <polygon points={shape.vertices.map((v) => `${v.x},${v.y}`).join(" ")} {...common} />;
  }
};
