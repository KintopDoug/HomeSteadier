// case-sha256: c350899e6a05ead31f29ec3bb9b3c12986efbb1b84e327cf9d25247c15c2ea99
// Regression case GARD-025, compiled from qa/regression/cases/garden/GARD-025.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-025) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-025: A polygon with fewer than three corners cannot be closed", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-poly");
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const canvasEl = page.getByTestId("garden-canvas");
  await expect(canvasEl).toBeVisible();
  const box = (await canvasEl.boundingBox())!;
  const at = (x: number, y: number) => page.mouse.click(box.x + x, box.y + y);
  const panel = page.getByTestId("bed-draft-panel");
  await page.getByRole("group", { name: "Tool" }).getByRole("button", { name: "Polygon" }).click();
  const beds = async () => {
    const res = await api.get(`/api/Garden/${garden.id}/beds`);
    expect(res.status()).toBe(200);
    return (await res.json()) as Array<{ name: string; shapeType: string; geometry: { vertices: unknown[] } }>;
  };

  await test.step("1. Click two points and press Enter", async () => {
    await at(150, 120);
    await at(350, 120);
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("polygon-refusal")).toHaveText("A polygon needs at least 3 corners.");
    await expect(panel).toBeHidden();
    expect(await beds()).toEqual([]);
    await shot(page, "warning shown and no save panel");
  });
});
