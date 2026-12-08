// Run with: node --test qa/splice-spec.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { findTests, splice } from "./splice-spec.mjs";

const AC1 = `test("AC1: a bed can be drawn", async ({ page }) => {
  // a comment with a ) bracket and test.skip
  await expect(page.getByText("Bed )}")).toBeVisible();
});`;
const AC8 = `test("AC8: Space pans the canvas", async ({ page }) => {
  await page.getByRole("button", { name: "Rectangle" }).click();
  await page.keyboard.press("Space");
  await expect(page.getByTestId("garden-bed-1")).toBeVisible();
  await expect.poll(() => position(page)).toEqual({ x: 1, y: 2 });
});`;
const AC10 = `test('AC10: a template and a regex', async ({ page }) => {
  const name = \`bed \${["a", "b"].map((x) => \`\${x}}\`).join()}\`;
  await expect(page.getByText(/it's \\( [)}/]/)).toHaveText(name);
});`;
const HEAD = `import { test, expect } from "../fixtures";\n\nconst half = (n) => n / 2 / 1;\n`;
const spec = `${HEAD}\ntest.describe("garden", () => {\n${AC1}\n\n${AC8}\n\n${AC10}\n});\n`;

const fixed = AC8.replace(`await page.keyboard.press("Space");`, `await page.getByTestId("garden-canvas").focus();\n  await page.keyboard.press("Space");`);

test("finds each test despite brackets and quotes inside strings, comments, templates and regexes", () => {
  assert.deepEqual(findTests(spec).map((t) => t.id), ["AC1", "AC8", "AC10"]);
});

test("replaces exactly the named block and leaves everything else byte-identical", () => {
  assert.equal(splice(spec, `// focus the canvas first\n${fixed}\n`, ["AC8"]), spec.replace(AC8, () => fixed));
});

test("replaces several named blocks at once", () => {
  const first = AC1.replace("Bed )}", "Bed 1");
  assert.equal(splice(spec, `${fixed}\n\n${first}`, ["AC1", "AC8"]), spec.replace(AC1, () => first).replace(AC8, () => fixed));
});

test("does not mistake AC1 for AC10", () => {
  assert.throws(() => splice(spec, AC10, ["AC1"]), /not asked for/);
});

const rejects = (name, replacement, pattern, original = spec) =>
  test(`rejects ${name}`, () => assert.throws(() => splice(original, replacement, ["AC8"]), pattern));

rejects("a title that is not in the previous spec", fixed, /has 0 tests/, spec.replace(AC8, ""));
rejects("a title that is twice in the previous spec", fixed, /has 2 tests/, spec.replace(AC8, () => `${AC8}\n${AC8}`));
rejects("a replacement with the same test twice", `${fixed}\n${fixed}`, /has 2 tests/);
rejects("an empty replacement", "", /has 0 tests/);
rejects("a missing criterion ID", fixed.replace("AC8: ", ""), /not asked for/);
rejects("another criterion's ID", fixed.replace("AC8", "AC9"), /not asked for/);
rejects("a changed title", fixed.replace("pans the canvas", "does something"), /keep the title/);
rejects("code outside the test block", `const x = 1;\n${fixed}`, /only test\(\) blocks/);
rejects("an extra test", `${fixed}\ntest("extra", async () => {});`, /not asked for/);
rejects(".skip", fixed.replace("await page", "test.skip(true, 'no');\n  await page"), /skip/);
rejects(".fixme", fixed.replace("await page", "test.fixme();\n  await page"), /fixme/);
rejects(".only", fixed.replace("await page", "test.only;\n  await page"), /only/);
rejects("test.info().skip()", fixed.replace("await page", "test.info().skip();\n  await page"), /skip/);
rejects("test.fail", fixed.replace("await page", "test.fail();\n  await page"), /\.fail/);
rejects("test.slow", fixed.replace("await page", "test.slow();\n  await page"), /\.slow/);
rejects("test.info().fail()", fixed.replace("await page", "test.info().fail();\n  await page"), /\.fail/);
rejects("testInfo.slow()", fixed.replace("await page", "testInfo.slow();\n  await page"), /\.slow/);
rejects("a marker destructured from test", fixed.replace("await page", "const { skip } = test;\n  skip(true);\n  await page"), /destructuring/);
rejects("bracket access on test", fixed.replace("await page", "test['skip']();\n  await page"), /bracket access/);
rejects("fewer expect() calls", fixed.replace(/\n {2}await expect\.poll.*/, ""), /1 expect\(\) calls.*had 2/);
rejects("expect() calls that are only in a comment", fixed.replace("await expect.poll", "// await expect.poll"), /had 2/);
rejects("unbalanced brackets", fixed.slice(0, -4), /unbalanced/);
