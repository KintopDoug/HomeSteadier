/** Crop sprites (#186): top-down SVG icons in assets/crops, defined once as shared groups and referenced with <use>. */
const PALETTE = ["#d84a3a", "#4f9d3f", "#e0a22c", "#8e5bb5", "#2f8fb0", "#c9692a", "#7a9a2e", "#b5456f"];

/** Tinted fill colour per crop id, used when plants are too small or too many to draw as sprites. */
export const cropColour = (cropId: number): string => PALETTE[Math.abs(Math.trunc(cropId)) % PALETTE.length];

/** Switch from sprites to a tinted fill above this many plants in the bed, or below this sprite size on screen. */
export const MAX_SPRITES = 2000;
export const MIN_SPRITE_PX = 4;

export const GENERIC_ICON = "generic";

/** Icons drawn for one crop, by slug of the crop name (see slug()). */
const CROP_ICONS: Record<string, string> = {
  tomato: "tomato",
  pepper: "pepper",
  lettuce: "lettuce",
  carrot: "carrot",
  onion: "onion",
  garlic: "garlic",
  potato: "potato",
  "bush-bean": "bean",
  "pole-bean": "bean",
  "garden-pea": "pea",
  cucumber: "cucumber",
  zucchini: "squash",
  "yellow-summer-squash": "squash",
  "butternut-squash": "squash",
  pumpkin: "pumpkin",
  eggplant: "eggplant",
  radish: "radish",
  beet: "beet",
  broccoli: "broccoli",
  cauliflower: "broccoli",
  sunflower: "sunflower",
  corn: "corn",
  basil: "basil",
  kale: "kale",
  cabbage: "cabbage",
  strawberry: "strawberry",
};

/** Family icons for crops without their own. Keys are lower-case family names. */
const FAMILY_ICONS: Record<string, string> = {
  solanaceae: "solanaceae",
  brassicaceae: "brassicaceae",
  cucurbitaceae: "cucurbitaceae",
  fabaceae: "fabaceae",
  apiaceae: "apiaceae",
  amaryllidaceae: "amaryllidaceae",
  alliaceae: "amaryllidaceae",
  lamiaceae: "lamiaceae",
  amaranthaceae: "amaranthaceae",
};

/** Family of each seeded crop (crop_types.csv); plantings carry only the crop name. A test keeps it in step with the CSV. */
export const CROP_FAMILIES: Record<string, string> = {
  "Tomato": "Solanaceae",
  "Cucumber": "Cucurbitaceae",
  "Kohlrabi": "Brassicaceae",
  "Corn": "Poaceae",
  "Potato": "Solanaceae",
  "Bush Bean": "Fabaceae",
  "Pole Bean": "Fabaceae",
  "Basil": "Lamiaceae",
  "Mint": "Lamiaceae",
  "Lemon Balm": "Lamiaceae",
  "Lime Balm": "Lamiaceae",
  "Beet": "Amaranthaceae",
  "Turnip": "Brassicaceae",
  "Pepper": "Solanaceae",
  "Zucchini": "Cucurbitaceae",
  "Yellow Summer Squash": "Cucurbitaceae",
  "Butternut Squash": "Cucurbitaceae",
  "Pumpkin": "Cucurbitaceae",
  "Watermelon": "Cucurbitaceae",
  "Cantaloupe": "Cucurbitaceae",
  "Carrot": "Apiaceae",
  "Radish": "Brassicaceae",
  "Lettuce": "Asteraceae",
  "Spinach": "Amaranthaceae",
  "Kale": "Brassicaceae",
  "Broccoli": "Brassicaceae",
  "Cauliflower": "Brassicaceae",
  "Cabbage": "Brassicaceae",
  "Brussels Sprouts": "Brassicaceae",
  "Swiss Chard": "Amaranthaceae",
  "Onion": "Amaryllidaceae",
  "Garlic": "Amaryllidaceae",
  "Leek": "Amaryllidaceae",
  "Shallot": "Amaryllidaceae",
  "Eggplant": "Solanaceae",
  "Okra": "Malvaceae",
  "Asparagus": "Asparagaceae",
  "Celery": "Apiaceae",
  "Parsnip": "Apiaceae",
  "Rutabaga": "Brassicaceae",
  "Sweet Potato": "Convolvulaceae",
  "Garden Pea": "Fabaceae",
  "Fava Bean": "Fabaceae",
  "Edamame": "Fabaceae",
  "Arugula": "Brassicaceae",
  "Collard Greens": "Brassicaceae",
  "Mustard Greens": "Brassicaceae",
  "Bok Choy": "Brassicaceae",
  "Endive": "Asteraceae",
  "Fennel": "Apiaceae",
  "Rosemary": "Lamiaceae",
  "Thyme": "Lamiaceae",
  "Oregano": "Lamiaceae",
  "Sage": "Lamiaceae",
  "Cilantro": "Apiaceae",
  "Dill": "Apiaceae",
  "Parsley": "Apiaceae",
  "Chives": "Amaryllidaceae",
  "Sunflower": "Asteraceae",
  "Strawberry": "Rosaceae",
};

export const slug = (name: string): string =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const FAMILY_BY_SLUG = new Map(Object.entries(CROP_FAMILIES).map(([n, f]) => [slug(n), f.toLowerCase()]));

/** Icon name for a crop: its own icon, else its family's, else the generic leaf. `family` overrides the built-in table. */
export const cropIconName = (name: string | null | undefined, family?: string | null): string => {
  const s = slug(name ?? "");
  return CROP_ICONS[s] ?? FAMILY_ICONS[(family ?? FAMILY_BY_SLUG.get(s) ?? "").toLowerCase()] ?? GENERIC_ICON;
};

/** Element id of the shared group for an icon. */
export const cropIconId = (iconName: string): string => `crop-icon-${iconName}`;

/** Element id of the shared group to draw for a crop. */
export const cropSymbolId = (name: string | null | undefined, family?: string | null): string => cropIconId(cropIconName(name, family));
