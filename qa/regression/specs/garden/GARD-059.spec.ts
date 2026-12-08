// case-sha256: 0ee6a6b421974d7d334e1fd435fab3c50beb8cab93728edcaef3608fa37e7596
// Regression case GARD-059, compiled from qa/regression/cases/garden/GARD-059.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-059) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-059: A tap or an Esc-cancelled drag with the Ruler tool creates no ruler", async ({ page, request, shot }) => {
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

  await test.step("1. Choose Garden Assistant, press Ruler and click once on the canvas", async () => {
    await tool.getByRole("button", { name: "Ruler" }).click();
    await page.mouse.click(box.x + 150, box.y + 120);
    await expect(labels).toHaveCount(0);
    await expect(clear).toBeDisabled();
    await shot(page, "no ruler after a tap");
  });

  await test.step("2. Press and drag without releasing", async () => {
    await drag(120, 100, 200, 0, false);
    await expect(page.getByTestId("ruler-preview")).toBeVisible();
    await shot(page, "ruler preview");
  });

  await test.step("3. Press Esc, then release the mouse", async () => {
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await expect(page.getByTestId("ruler-preview")).toBeHidden();
    await expect(labels).toHaveCount(0);
    await expect(clear).toBeDisabled();
    await shot(page, "cancelled, nothing drawn");
  });
});
