// case-sha256: 273694bf7581329bb89e18a323408d8d1258c149908731ca25a0cb39b40e7ece
// Regression case GARD-028, compiled from qa/regression/cases/garden/GARD-028.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-028) and re-stamp the hash below.
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-028: A polygon corner that would make the edges cross is refused", async ({ page, request, shot }) => {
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

  await test.step("1. Choose Garden Assistant, press Polygon and click three corners", async () => {
    await click(160, 200);
    await click(300, 200);
    await click(160, 300);
    await expect(page.getByTestId("polygon-refusal")).toHaveCount(0);
    await shot(page, "three corners placed");
  });

  await test.step("2. Move the pointer to a corner that would cross the first edge", async () => {
    const p = at(220, 100);
    await page.mouse.move(p.x, p.y);
    await expect(page.getByTestId("polygon-refused")).toBeVisible();
    await shot(page, "red marker on the refused corner");
  });

  await test.step("3. Click there", async () => {
    await click(220, 100);
    await expect(page.getByTestId("polygon-refusal")).toHaveText("That corner would make the edges cross.");
    await shot(page, "refusal warning");
  });

  await test.step("4. Press Enter, name the bed and press Save", async () => {
    await page.keyboard.press("Enter");
    await expect(panel).toBeVisible();
    await saveAs("No Cross");
    const saved = await beds();
    expect(saved).toHaveLength(1);
    expect(saved[0].name).toBe("No Cross");
    expect(saved[0].shapeType).toBe("polygon");
    expect(saved[0].geometry.vertices).toHaveLength(3);
    await shot(page, "triangle saved without the refused corner");
  });
});
