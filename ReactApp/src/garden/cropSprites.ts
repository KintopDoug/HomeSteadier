/** Placeholder sprite colours per crop (#185) until the artwork lands; one stable colour per crop id. */
const PALETTE = ["#d84a3a", "#4f9d3f", "#e0a22c", "#8e5bb5", "#2f8fb0", "#c9692a", "#7a9a2e", "#b5456f"];

export const cropColour = (cropId: number): string => PALETTE[Math.abs(Math.trunc(cropId)) % PALETTE.length];

export const cropSpriteId = (bedId: number, cropId: number) => `crop-${bedId}-${cropId}`;

/** Switch from sprites to a tinted fill above this many plants in the bed, or below this sprite size on screen. */
export const MAX_SPRITES = 2000;
export const MIN_SPRITE_PX = 4;
