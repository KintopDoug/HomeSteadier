// case-sha256: a86294e00cd41c37caa4be2d19777f16ba2e5e859de7b7e479fa0474922d3aca
// Regression case GARD-011, compiled from qa/regression/cases/garden/GARD-011.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-011) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-011: A drag smaller than one snap step draws nothing", async ({ page, request, shot }) => {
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

  await test.step("1. Drag by a single pixel", async () => {
    await drag(1, 1);
    await expect(panel).toBeHidden();
    await shot(page, "no panel after a one pixel drag");
  });

  await test.step("2. Drag 200 px wide with no vertical movement", async () => {
    await drag(200, 0);
    await expect(panel).toBeHidden();
    await shot(page, "no panel after a flat drag");
  });

  await test.step("3. Drag a normal rectangle and release", async () => {
    await drag(200, 120);
    await expect(panel).toBeVisible();
    await shot(page, "normal drag opens the panel");
  });
});
