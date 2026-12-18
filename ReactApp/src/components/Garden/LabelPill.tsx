import type { LabelBox } from "../../garden/labelLayout";

/** Semi-opaque rounded backing so a label stays legible over crop sprites and the bed fill. */
export const LabelPill = ({ box }: { box: LabelBox }) => (
  <rect
    x={box.at.x - box.width / 2}
    y={box.at.y - box.height / 2}
    width={box.width}
    height={box.height}
    rx={box.height / 2}
    fill="#fffdf6"
    fillOpacity={0.92}
    stroke="#3b2a17"
    strokeOpacity={0.18}
    style={{ filter: "drop-shadow(0 1px 1.5px rgba(30, 20, 8, 0.35))" }}
  />
);
