import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
import { check, select } from "./regression/regression.mjs";

// The regression suite: same browser/evidence settings as per-PR QA, different tests. Which cases run is
// chosen by QA_REGRESSION_FILTER (see qa/regression/README.md); qa/regression.sh and regression.yml set it.
//
// The suite refuses to load if any spec is stale (its case changed since it was compiled) or breaks the spec
// rules, so whatever runs here is exactly what the written instructions say.
const { cases, problems } = check();
if (problems.length) {
  throw new Error(`Regression suite is not runnable:\n${problems.map((p) => `  - ${p}`).join("\n")}`);
}
const selected = select(cases, process.env.QA_REGRESSION_FILTER ?? "");
if (selected.length === 0) {
  throw new Error(`No regression cases match filter "${process.env.QA_REGRESSION_FILTER ?? ""}".`);
}

export default defineConfig({
  ...base,
  testDir: "./regression/specs",
  testMatch: selected.map((c) => `**/${c.id}.spec.ts`),
  outputDir: "./regression-out/test-results",
  // Cases are short user journeys; leave room for a cold dev server on the first navigation.
  timeout: 120_000,
  reporter: [["list"], ["json", { outputFile: "regression-out/results.json" }]],
  use: {
    ...base.use,
    // A long suite would push a video per case to the evidence branch; keep them for failures only.
    // Screenshots (and the numbered `shot`s each step takes) are always kept.
    video: process.env.QA_VIDEO === "off" ? "off" : "retain-on-failure",
  },
});
