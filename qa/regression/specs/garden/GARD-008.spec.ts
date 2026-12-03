// case-sha256: 3257dca86e70f61f320f85185bfac8d852cd06589ead145054e622e47677ecd0
// Regression case GARD-008, compiled from qa/regression/cases/garden/GARD-008.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-008) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-008: Cancel in the new-bed panel discards the drawn bed", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-draw");
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  const beds = async () => {
    const res = await api.get(`/api/Garden/${garden.id}/beds`);
    expect(res.status()).toBe(200);
    return (await res.json()) as Array<{ name: string; shapeType: string; sunlightHours: number; geometry: { width: number; length: number } }>;
  };
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const canvasEl = page.getByTestId("garden-canvas");
  await expect(canvasEl).toBeVisible();
  const box = (await canvasEl.boundingBox())!;
  const sx = box.x + 120, sy = box.y + 100;
  const panel = page.getByTestId("bed-draft-panel");
  const drag = async (dx: number, dy: number, release = true) => {
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    await page.mouse.move(sx + dx, sy + dy, { steps: 8 });
    if (release) await page.mouse.up();
  };

  await test.step("1. Press Rectangle, drag on the canvas and release", async () => {
    await page.getByRole("group", { name: "Tool" }).getByRole("button", { name: "Rectangle" }).click();
    await drag(200, 120);
    await expect(panel).toBeVisible();
    await shot(page, "new bed panel");
  });

  await test.step("2. Type a name and press Cancel", async () => {
    await panel.getByLabel(/^Name/).fill("Discarded Bed");
    await panel.getByRole("button", { name: "Cancel" }).click();
    await expect(panel).toBeHidden();
    await expect(page.getByText("This garden has no beds yet. Draw your first bed to get started.")).toBeVisible();
    expect(await beds()).toEqual([]);
    await shot(page, "draft discarded");
  });
});
