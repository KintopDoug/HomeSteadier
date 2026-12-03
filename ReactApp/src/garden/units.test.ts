import { describe, expect, it } from "vitest";
import {
  formatLength,
  gridSizeMetres,
  normalizeUnitSystem,
  parseLength,
  scaleBar,
  snapStepMetres,
  snapToStep,
} from "./units";

describe("formatLength", () => {
  it("formats imperial as feet and inches", () => {
    expect(formatLength(1.3716, "imperial")).toBe(`4' 6"`);
    expect(formatLength(1.2192, "imperial")).toBe(`4'`);
    expect(formatLength(0.1524, "imperial")).toBe(`6"`);
    expect(formatLength(0, "imperial")).toBe(`0"`);
    expect(formatLength(-1.3716, "imperial")).toBe(`-4' 6"`);
  });
  it("rounds imperial to the nearest inch, carrying into feet", () => {
    expect(formatLength(1.2192 - 0.005, "imperial")).toBe(`4'`);
    expect(formatLength(0.3047, "imperial")).toBe(`1'`);
  });
  it("formats metric with two decimals", () => {
    expect(formatLength(1.35, "metric")).toBe("1.35 m");
    expect(formatLength(2, "metric")).toBe("2.00 m");
    expect(formatLength(-0.001, "metric")).toBe("0.00 m");
  });
});

describe("parseLength", () => {
  it("parses imperial feet + inches in several spellings", () => {
    for (const text of [`4' 6"`, `4'6`, `4 ft 6 in`, `4 6`, `54"`, `54 in`, `4.5'`, `4.5 ft`, `4.5`]) {
      expect(parseLength(text, "imperial")).toBeCloseTo(1.3716, 6);
    }
  });
  it("parses metric", () => {
    expect(parseLength("1.35", "metric")).toBeCloseTo(1.35);
    expect(parseLength("1,35 m", "metric")).toBeCloseTo(1.35);
    expect(parseLength("135 cm", "metric")).toBeCloseTo(1.35);
    expect(parseLength("1350 mm", "metric")).toBeCloseTo(1.35);
  });
  it("rejects invalid input", () => {
    for (const text of ["", "abc", "-1", "1.2.3", "4' x"]) {
      expect(parseLength(text, "imperial")).toBeNull();
      expect(parseLength(text, "metric")).toBeNull();
    }
  });
  it("round-trips within display precision when switching back and forth", () => {
    for (const metres of [0.0254, 0.3048, 1.3716, 7.62, 30.48]) {
      const imperial = formatLength(metres, "imperial");
      expect(parseLength(imperial, "imperial")).toBeCloseTo(metres, 6);
    }
    for (const metres of [0.01, 0.1, 1.35, 12.5]) {
      expect(parseLength(formatLength(metres, "metric"), "metric")).toBeCloseTo(metres, 6);
    }
  });
});

describe("snap and grid", () => {
  it("uses 6 in imperial and 10 cm metric", () => {
    expect(snapStepMetres("imperial")).toBeCloseTo(0.1524);
    expect(snapStepMetres("metric")).toBeCloseTo(0.1);
    expect(snapToStep(1.37, "imperial")).toBeCloseTo(1.3716);
    expect(snapToStep(1.34, "metric")).toBeCloseTo(1.3);
  });
  it("has a grid per system", () => {
    expect(gridSizeMetres("imperial")).toBeCloseTo(0.3048);
    expect(gridSizeMetres("metric")).toBe(0.5);
  });
});

describe("scaleBar", () => {
  it("labels in the active unit", () => {
    expect(scaleBar(100, "imperial").label).toMatch(/ft|in/);
    expect(scaleBar(100, "metric").label).toBe("1 m");
    expect(scaleBar(1000, "metric").label).toBe("10 cm");
    expect(scaleBar(100, "metric").widthPx).toBeLessThanOrEqual(140);
  });
});

describe("normalizeUnitSystem", () => {
  it("defaults to imperial", () => {
    expect(normalizeUnitSystem("metric")).toBe("metric");
    expect(normalizeUnitSystem(undefined)).toBe("imperial");
    expect(normalizeUnitSystem("weird")).toBe("imperial");
  });
});
