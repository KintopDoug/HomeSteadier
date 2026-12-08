// case-sha256: bc15fa229747f348ad1193cc44e1e50e9e89020ba64c110213cec108d5780426
// Regression case GARD-057, compiled from qa/regression/cases/garden/GARD-057.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-057) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-057: A ruler's length label follows the Imperial or Metric setting", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-ruler");
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const canvasEl = page.getByTestId("garden-canvas");
  await expect(canvasEl).toBeVisible();
  const box = (await canvasEl.boundingBox())!;
  const tool = page.getByRole("group", { name: "Tool" });
  const units = page.getByRole("group", { name: "Units" });
  const clear = page.getByRole("button", { name: "Clear rulers" });
  const labels = page.getByTestId(/^ruler-length-\d+$/);
  const drag = async (x: number, y: number, dx: number, dy: number, release = true) => {
    await page.mouse.move(box.x + x, box.y + y);
    await page.mouse.down();
    await page.mouse.move(box.x + x + dx, box.y + y + dy, { steps: 8 });
    if (release) await page.mouse.up();
  };
  const metres = async (i: number) => parseFloat((await labels.nth(i).textContent())!);

  await test.step("1. Choose Garden Assistant, press Ruler and drag a ruler", async () => {
    await tool.getByRole("button", { name: "Ruler" }).click();
    await drag(120, 100, 300, 0);
    await expect(labels).toHaveCount(1);
    await expect(labels.first()).toContainText("'");
    await shot(page, "imperial ruler label");
  });
  const imperial = async () => (await labels.first().textContent())!;
  const before = await imperial();

  await test.step("2. Press Metric", async () => {
    await units.getByRole("button", { name: "Metric" }).click();
    await expect(labels.first()).toHaveText(/ m$/);
    await shot(page, "metric ruler label");
  });

  await test.step("3. Press Imperial", async () => {
    await units.getByRole("button", { name: "Imperial" }).click();
    await expect(labels.first()).toHaveText(before);
    await shot(page, "imperial ruler label again");
  });
});
