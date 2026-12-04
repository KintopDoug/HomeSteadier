// case-sha256: 126dc238d4f9e8c33eafc4a353455724b4cd3cbdfb172972dba835a0cfbf32bf
// Regression case GARD-010, compiled from qa/regression/cases/garden/GARD-010.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-010) and re-stamp the hash below.
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-010: A new bed cannot be saved without a name", async ({ page, request, shot }) => {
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

  await test.step("2. Clear the prefilled Name so it is empty and press Save", async () => {
    await panel.getByLabel(/^Name/).fill("");
    await panel.getByRole("button", { name: "Save" }).click();
    await expect(panel.getByText("Name is required.")).toBeVisible();
    await expect(panel).toBeVisible();
    expect(await beds()).toEqual([]);
    await shot(page, "name required error");
  });
});
