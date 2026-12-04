// case-sha256: ef4ad0e0ba7a9a66e5ddd8fdf258ca5d49b1939dbb797a9d56fdc78b8ca29d49
// Regression case GARD-029, compiled from qa/regression/cases/garden/GARD-029.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-029) and re-stamp the hash below.
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-029: A new bed's name is prefilled as Bed #N and can be saved without typing", async ({ page, request, shot }) => {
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
  const drag = async (dx: number, dy: number, fromX = sx, fromY = sy) => {
    await page.mouse.move(fromX, fromY);
    await page.mouse.down();
    await page.mouse.move(fromX + dx, fromY + dy, { steps: 8 });
    await page.mouse.up();
  };

  await test.step("1. Press Rectangle, drag on the canvas and release", async () => {
    await page.getByRole("group", { name: "Tool" }).getByRole("button", { name: "Rectangle" }).click();
    await drag(200, 120);
    await expect(panel).toBeVisible();
    await expect(panel.getByLabel(/^Name/)).toHaveValue("Bed #1");
    await shot(page, "new bed panel with Bed #1");
  });

  await test.step("2. Without changing Name, press Save", async () => {
    await panel.getByRole("button", { name: "Save" }).click();
    await expect(panel).toBeHidden();
    await expect(page.getByLabel("Bed #1")).toBeVisible();
    const saved = await beds();
    expect(saved).toHaveLength(1);
    expect(saved[0].name).toBe("Bed #1");
    await shot(page, "bed saved as Bed #1");
  });

  await test.step("3. Drag on an empty part of the canvas and release", async () => {
    await drag(150, 100, sx + 300, sy + 250);
    await expect(panel).toBeVisible();
    await expect(panel.getByLabel(/^Name/)).toHaveValue("Bed #2");
    await shot(page, "new bed panel with Bed #2");
  });
});
