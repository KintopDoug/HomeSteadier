/**
 * Unit conversion and formatting for the garden planner. Pure functions, no React/MobX/DOM.
 * Geometry is always stored and computed in metres; this module only translates to and from what
 * the user sees and types. Every garden feature should use these helpers, not its own maths.
 */

export type UnitSystem = "imperial" | "metric";

export const DEFAULT_UNIT_SYSTEM: UnitSystem = "imperial";

export const METRES_PER_INCH = 0.0254;
export const INCHES_PER_FOOT = 12;
const METRES_PER_FOOT = METRES_PER_INCH * INCHES_PER_FOOT;

/** Narrows whatever the API returned to a known system, defaulting to imperial. */
export const normalizeUnitSystem = (value: string | null | undefined): UnitSystem =>
  value === "metric" ? "metric" : DEFAULT_UNIT_SYSTEM;

/** Snap step in metres: 6 in (imperial) or 10 cm (metric). */
export const snapStepMetres = (system: UnitSystem): number => (system === "imperial" ? 6 * METRES_PER_INCH : 0.1);

/** Grid line spacing in metres: 1 ft (imperial) or 1 m (metric). */
export const gridSizeMetres = (system: UnitSystem): number => (system === "imperial" ? METRES_PER_FOOT : 1);

/** Rounds a length in metres to the nearest snap step. */
export const snapToStep = (metres: number, system: UnitSystem): number => {
  const step = snapStepMetres(system);
  return Math.round(metres / step) * step;
};

/**
 * Formats a length in metres. Imperial rounds to the nearest inch: `4' 6"`, `4'`, `6"`.
 * Metric shows two decimals: `1.35 m`.
 */
export const formatLength = (metres: number, system: UnitSystem): string => {
  if (!Number.isFinite(metres)) return "";
  if (system === "metric") {
    const rounded = Math.round(metres * 100) / 100;
    return `${(Object.is(rounded, -0) ? 0 : rounded).toFixed(2)} m`;
  }
  const totalInches = Math.round(Math.abs(metres) / METRES_PER_INCH);
  const sign = metres < 0 && totalInches > 0 ? "-" : "";
  const feet = Math.floor(totalInches / INCHES_PER_FOOT);
  const inches = totalInches % INCHES_PER_FOOT;
  if (feet === 0) return `${sign}${inches}"`;
  return inches === 0 ? `${sign}${feet}'` : `${sign}${feet}' ${inches}"`;
};

const NUMBER = String.raw`(\d+(?:\.\d+)?|\.\d+)`;
const FEET_UNIT = String.raw`(?:'|ft|feet|foot)`;
const INCH_UNIT = String.raw`(?:"|in|inch|inches)`;
const IMPERIAL_FEET_INCHES = new RegExp(`^${NUMBER}(?:\\s*${FEET_UNIT}\\s*|\\s+)${NUMBER}\\s*${INCH_UNIT}?$`, "i");
const IMPERIAL_BARE = new RegExp(`^${NUMBER}$`);
const IMPERIAL_FEET_ONLY = new RegExp(`^${NUMBER}\\s*${FEET_UNIT}$`, "i");
const IMPERIAL_INCHES_ONLY = new RegExp(`^${NUMBER}\\s*${INCH_UNIT}$`, "i");
const METRIC = new RegExp(`^${NUMBER}\\s*(m|metres|meters|cm|mm)?$`, "i");

/**
 * Parses what a user typed in the active unit and returns metres, or null if it isn't a valid,
 * non-negative length. Imperial accepts feet + inches (`4' 6"`, `4 ft 6 in`, `4'6`, `4 6`),
 * feet only (`4.5'`, `4.5`, a bare number means feet) or inches only (`54"`, `54 in`).
 * Metric accepts metres (`1.35`, `1,35 m`) and `cm` / `mm`.
 */
export const parseLength = (text: string, system: UnitSystem): number | null => {
  const input = text.trim().replace(/,/g, ".");
  if (input === "") return null;
  if (system === "metric") {
    const m = METRIC.exec(input);
    if (!m) return null;
    const value = Number(m[1]);
    const unit = (m[2] ?? "m").toLowerCase();
    return unit === "cm" ? value / 100 : unit === "mm" ? value / 1000 : value;
  }
  const inchesOnly = IMPERIAL_INCHES_ONLY.exec(input);
  if (inchesOnly) return Number(inchesOnly[1]) * METRES_PER_INCH;
  if (IMPERIAL_FEET_ONLY.test(input)) return Number(IMPERIAL_FEET_ONLY.exec(input)![1]) * METRES_PER_FOOT;
  const bare = IMPERIAL_BARE.exec(input);
  if (bare) return Number(bare[1]) * METRES_PER_FOOT;
  const m = IMPERIAL_FEET_INCHES.exec(input);
  if (!m) return null;
  return (Number(m[1]) * INCHES_PER_FOOT + Number(m[2])) * METRES_PER_INCH;
};

const IMPERIAL_BAR_INCHES = [1, 2, 6, 12, 24, 36, 60, 120, 240, 600, 1200, 2400, 6000, 12000, 24000, 60000, 120000, 240000];
const METRIC_BAR_METRES = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000];

/** Scale bar: the largest "nice" length in the active unit that fits in `maxBarPx`. `scale` is px per metre. */
export const scaleBar = (scale: number, system: UnitSystem, maxBarPx = 140): { widthPx: number; label: string } => {
  if (system === "metric") {
    let metres = METRIC_BAR_METRES[0];
    for (const step of METRIC_BAR_METRES) if (step * scale <= maxBarPx) metres = step;
    const label = metres >= 1 ? `${metres} m` : `${Math.round(metres * 100)} cm`;
    return { widthPx: metres * scale, label };
  }
  const pxPerInch = scale * METRES_PER_INCH;
  let inches = IMPERIAL_BAR_INCHES[0];
  for (const step of IMPERIAL_BAR_INCHES) if (step * pxPerInch <= maxBarPx) inches = step;
  return { widthPx: inches * pxPerInch, label: inches >= 12 ? `${inches / 12} ft` : `${inches} in` };
};

const SQ_FEET_PER_SQ_METRE = 1 / (METRES_PER_FOOT * METRES_PER_FOOT);

/** Formats an area in square metres: `12.5 sq ft` (imperial) or `1.16 m²` (metric). */
export const formatArea = (squareMetres: number, system: UnitSystem): string => {
  if (!Number.isFinite(squareMetres)) return "";
  if (system === "metric") return `${(Math.round(squareMetres * 100) / 100).toFixed(2)} m²`;
  const sqFt = Math.round(squareMetres * SQ_FEET_PER_SQ_METRE * 10) / 10;
  return `${Number.isInteger(sqFt) ? sqFt : sqFt.toFixed(1)} sq ft`;
};
