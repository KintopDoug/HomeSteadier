import type { BedShape } from "../../garden/gardenGeometry";
import type { GardenBed } from "../../viewModels/GardenViewModel";
import { BED_SHADOW_FILTER, SOIL_PATTERN } from "./GardenTextures";

const SELECTED_COLOR = "#f2b94b";
const OVERLAP_COLOR = "#e53935";
const WOOD_EDGE = "#6f4826";
const WOOD_TOP = "#b5875a";
const WOOD_HIGHLIGHT = "#d8b083";

/** Thickness of the timber frame drawn outside the bed's outline, in metres (a 2x boards' 1.5" plus a little). */
const FRAME_M = 0.05;
/** The frame never gets thinner than this on screen, so beds stay framed when zoomed out. */
const MIN_FRAME_PX = 2.5;
/** Shadow cast down and to the right, in metres on the ground. */
const SHADOW_M = { x: 0.07, y: 0.1 };

const Outline = ({ shape, ...rest }: { shape: BedShape } & React.SVGProps<SVGElement>) => {
  switch (shape.kind) {
    case "rectangle":
      return <rect x={-shape.width / 2} y={-shape.length / 2} width={shape.width} height={shape.length} {...(rest as React.SVGProps<SVGRectElement>)} />;
    case "circle":
      return <circle r={shape.radius} {...(rest as React.SVGProps<SVGCircleElement>)} />;
    case "polygon":
      return <polygon points={shape.vertices.map((v) => `${v.x},${v.y}`).join(" ")} {...(rest as React.SVGProps<SVGPolygonElement>)} />;
  }
};

/**
 * Prototype (garden-canvas-restyle): a bed drawn as a raised timber bed: a blurred shadow on the lawn, a wooden frame
 * outside the outline, tilled soil inside it and a soft inner shadow where the soil meets the boards. Drawn in bed-local
 * metres inside the bed's rotated group, so the shadow offset is turned back by the bed's rotation to stay down-right.
 */
export const BedShapeElement = ({ bed, selected, overlapping = false, scale = 100 }: { bed: GardenBed; selected: boolean; overlapping?: boolean; scale?: number }) => {
  const { shape, rotationDeg } = bed.placement;
  const frame = Math.max(FRAME_M, MIN_FRAME_PX / scale);
  const th = (-rotationDeg * Math.PI) / 180;
  const shadow = { x: SHADOW_M.x * Math.cos(th) - SHADOW_M.y * Math.sin(th), y: SHADOW_M.x * Math.sin(th) + SHADOW_M.y * Math.cos(th) };
  const clipId = `bed-soil-clip-${bed.id}`;
  return (
    <g data-bed-style="raised">
      <defs>
        <clipPath id={clipId}>
          <Outline shape={shape} />
        </clipPath>
      </defs>
      <g transform={`translate(${shadow.x} ${shadow.y})`} filter={`url(#${BED_SHADOW_FILTER})`} pointerEvents="none">
        <Outline shape={shape} fill="#1d1408" fillOpacity={0.35} stroke="#1d1408" strokeOpacity={0.35} strokeWidth={frame * 2} />
      </g>
      {/* Frame: a wide stroke whose inner half the soil covers, leaving the outer half as the boards. */}
      <Outline shape={shape} fill="none" stroke={WOOD_EDGE} strokeWidth={frame * 2} strokeLinejoin="miter" />
      <Outline shape={shape} fill="none" stroke={WOOD_TOP} strokeWidth={frame * 2 - Math.min(0.012, frame * 0.4)} strokeLinejoin="miter" />
      <Outline shape={shape} fill="none" stroke={WOOD_HIGHLIGHT} strokeWidth={frame * 0.9} strokeOpacity={0.55} strokeLinejoin="miter" />
      <Outline shape={shape} fill={`url(#${SOIL_PATTERN})`} />
      <g clipPath={`url(#${clipId})`} pointerEvents="none">
        <Outline shape={shape} fill="none" stroke="#1d1005" strokeOpacity={0.45} strokeWidth={Math.max(0.09, 6 / scale)} />
      </g>
      {overlapping && <Outline shape={shape} fill={OVERLAP_COLOR} fillOpacity={0.3} pointerEvents="none" />}
      {(selected || overlapping) && (
        <>
          <Outline shape={shape} fill="none" stroke={overlapping ? OVERLAP_COLOR : SELECTED_COLOR} strokeOpacity={0.35} strokeWidth={12} vectorEffect="non-scaling-stroke" pointerEvents="none" />
          <Outline shape={shape} fill="none" stroke={overlapping ? OVERLAP_COLOR : SELECTED_COLOR} strokeWidth={3} vectorEffect="non-scaling-stroke" pointerEvents="none" />
        </>
      )}
    </g>
  );
};
