// case-sha256: e1ae81dfc7ab9ac5fb8a497a3c9b71af8b4e4330b42c1f2a30aff652b4092fa1
// Regression case GARD-009, compiled from qa/regression/cases/garden/GARD-009.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-009) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-009: Escape cancels a drawing in progress and an unsaved draft", async ({ page, request, shot }) => {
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

  await page.getByRole("group", { name: "Tool" }).getByRole("button", { name: "Rectangle" }).click();

  await test.step("1. Drag without releasing, then press Esc", async () => {
    await drag(200, 120, false);
    await expect(page.getByTestId("bed-draft-preview")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("bed-draft-preview")).toBeHidden();
    await expect(page.getByTestId("bed-draft-size")).toBeHidden();
    await expect(panel).toBeHidden();
    await shot(page, "drawing cancelled by Esc");
  });

  await test.step("2. Release, draw again so the panel opens, then press Esc", async () => {
    await page.mouse.up();
    await expect(panel).toBeHidden();
    await drag(200, 120);
    await expect(panel).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(page.getByText("This garden has no beds yet. Draw your first bed to get started.")).toBeVisible();
    expect(await beds()).toEqual([]);
    await shot(page, "unsaved draft dismissed by Esc");
  });
});
