// case-sha256: 4cce842e965d445c44f4189cb73ee13717d1f4c1b9b0730990d4b92d5742f9b3
// Regression case GARD-027, compiled from qa/regression/cases/garden/GARD-027.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-027) and re-stamp the hash below.
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-027: A polygon with fewer than three corners cannot be closed", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-polygon");
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  type Bed = { name: string; shapeType: string; geometry: { vertices: Array<{ x: number; y: number }> } };
  const beds = async () => {
    const res = await api.get(`/api/Garden/${garden.id}/beds`);
    expect(res.status()).toBe(200);
    return (await res.json()) as Bed[];
  };
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const canvasEl = page.getByTestId("garden-canvas");
  await expect(canvasEl).toBeVisible();
  const box = (await canvasEl.boundingBox())!;
  const at = (x: number, y: number) => ({ x: box.x + x, y: box.y + y });
  const click = async (x: number, y: number) => {
    const p = at(x, y);
    await page.mouse.move(p.x, p.y);
    await page.mouse.click(p.x, p.y);
  };
  const panel = page.getByTestId("bed-draft-panel");
  await page.getByRole("group", { name: "Tool" }).getByRole("button", { name: "Polygon" }).click();
  const square = async () => {
    await click(160, 140);
    await click(300, 140);
    await click(300, 280);
    await click(160, 280);
  };
  const saveAs = async (name: string) => {
    await panel.getByLabel(/^Name/).fill(name);
    await panel.getByRole("button", { name: "Save" }).click();
    await expect(panel).toBeHidden();
  };

  await test.step("1. Choose Garden Assistant, press Polygon, click two corners and press Enter", async () => {
    await click(160, 140);
    await click(300, 140);
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("polygon-refusal")).toHaveText("A polygon needs at least 3 corners.");
    await expect(panel).toBeHidden();
    expect(await beds()).toEqual([]);
    await shot(page, "two corners refused");
  });
});
