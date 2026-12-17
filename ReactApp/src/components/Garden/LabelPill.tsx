import type { LabelBox } from "../../garden/labelLayout";

/** Semi-opaque rounded backing so a label stays legible over crop sprites and the bed fill. */
export const LabelPill = ({ box }: { box: LabelBox }) => (
  <rect
    x={box.at.x - box.width / 2}
    y={box.at.y - box.height / 2}
    width={box.width}
    height={box.height}
    rx={box.height / 2}
    fill="#f4f1e8"
    fillOpacity={0.75}
  />
);
