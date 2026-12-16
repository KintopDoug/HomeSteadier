import { describe, expect, it } from "vitest";
import csvText from "../../../HomeSteadier.Database/Seeds/crop_types.csv?raw";
import { CROP_FAMILIES, GENERIC_ICON, cropIconName, slug } from "./cropSprites";

const csv = csvText.trim().split(/\r?\n/).slice(1).map((l: string) => l.split(","));
const iconFiles = new Set(Object.keys(import.meta.glob("../assets/crops/*.svg")).map((f) => f.replace(/^.*\//, "").replace(/\.svg$/, "")));

describe("cropSprites", () => {
  it("resolves every crop in crop_types.csv to an icon that exists", () => {
    expect(csv.length).toBeGreaterThan(50);
    for (const [name, , family] of csv) {
      expect(iconFiles.has(cropIconName(name)), name).toBe(true);
      expect(iconFiles.has(cropIconName(name, family)), name).toBe(true);
    }
  });

  it("keeps the built-in family table in step with the CSV", () => {
    expect(Object.fromEntries(csv.map(([n, , f]: string[]) => [n, f]))).toEqual(CROP_FAMILIES);
  });

  it("gives the common crops their own icon", () => {
    const own = ["Tomato", "Pepper", "Lettuce", "Carrot", "Onion", "Garlic", "Potato", "Bush Bean", "Garden Pea", "Cucumber", "Zucchini", "Corn", "Basil", "Kale", "Cabbage", "Strawberry"];
    const icons = own.map((n) => cropIconName(n));
    expect(icons.every((i) => i !== GENERIC_ICON && !i.endsWith("aceae"))).toBe(true);
    expect(new Set(icons).size).toBeGreaterThanOrEqual(15);
  });

  it("falls back to the family icon, then the generic leaf", () => {
    expect(cropIconName("Kohlrabi")).toBe("brassicaceae");
    expect(cropIconName("Mint")).toBe("lamiaceae");
    expect(cropIconName("Okra")).toBe(GENERIC_ICON);
    expect(cropIconName("Unknown crop", "Solanaceae")).toBe("solanaceae");
    expect(cropIconName(undefined)).toBe(GENERIC_ICON);
  });

  it("slugs names", () => expect(slug("Brussels Sprouts")).toBe("brussels-sprouts"));
});
