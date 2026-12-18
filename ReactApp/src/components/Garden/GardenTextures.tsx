import { memo } from "react";

/**
 * Prototype (garden-canvas-restyle): shared paint for the 2D canvas, defined once in the canvas's <svg>.
 *
 * Patterns use userSpaceOnUse, so they are measured in the units of the element that uses them: inside a bed's group that
 * is metres and they rotate with the bed; the lawn is drawn in screen space and given the viewport as patternTransform.
 */
export const LAWN_PATTERN = "garden-lawn";
export const SOIL_PATTERN = "garden-soil";
export const PLANT_SHADOW = "garden-plant-shadow";
export const BED_SHADOW_FILTER = "garden-bed-shadow";

const mulberry = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const SOIL_TILE = 0.4;
const soilSpeckles = (() => {
  const r = mulberry(11);
  const colours = ["#4a301c", "#3b2615", "#8a6442", "#6d4c2f", "#a07a55"];
  return Array.from({ length: 90 }, () => ({
    x: r() * SOIL_TILE,
    y: r() * SOIL_TILE,
    rx: 0.004 + r() * 0.012,
    ry: 0.003 + r() * 0.008,
    a: r() * 180,
    c: colours[Math.floor(r() * colours.length)],
    o: 0.45 + r() * 0.5,
  }));
})();

const LAWN_TILE = 0.5;
const lawnBlades = (() => {
  const r = mulberry(5);
  const colours = ["#7ba14f", "#8fb660", "#759c4a", "#97bd68"];
  return Array.from({ length: 160 }, () => {
    const x = r() * LAWN_TILE;
    const y = r() * LAWN_TILE;
    const len = 0.01 + r() * 0.018;
    const a = (-30 + r() * 60) * (Math.PI / 180);
    return { x, y, x2: x + Math.sin(a) * len, y2: y - Math.cos(a) * len, c: colours[Math.floor(r() * colours.length)] };
  });
})();

export const GardenTextures = memo(() => (
  <defs>
    <pattern id={SOIL_PATTERN} patternUnits="userSpaceOnUse" width={SOIL_TILE} height={SOIL_TILE}>
      <rect width={SOIL_TILE} height={SOIL_TILE} fill="#5e3f26" />
      {soilSpeckles.map((s, i) => (
        <ellipse key={i} cx={s.x} cy={s.y} rx={s.rx} ry={s.ry} transform={`rotate(${s.a} ${s.x} ${s.y})`} fill={s.c} opacity={s.o} />
      ))}
    </pattern>
    <pattern id={LAWN_PATTERN} patternUnits="userSpaceOnUse" width={LAWN_TILE} height={LAWN_TILE}>
      <rect width={LAWN_TILE} height={LAWN_TILE} fill="#86ab59" />
      {lawnBlades.map((b, i) => (
        <line key={i} x1={b.x} y1={b.y} x2={b.x2} y2={b.y2} stroke={b.c} strokeWidth={0.005} strokeLinecap="round" />
      ))}
    </pattern>
    {/* Soft round shadow under each plant, offset down-right by the caller. */}
    <radialGradient id={PLANT_SHADOW}>
      <stop offset="0" stopColor="#1a1208" stopOpacity={0.45} />
      <stop offset="0.6" stopColor="#1a1208" stopOpacity={0.22} />
      <stop offset="1" stopColor="#1a1208" stopOpacity={0} />
    </radialGradient>
    <filter id={BED_SHADOW_FILTER} x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation={0.05} />
    </filter>
  </defs>
));
