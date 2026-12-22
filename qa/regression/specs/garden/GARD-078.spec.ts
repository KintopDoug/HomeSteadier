// case-sha256: d92124c99712df6bd4f82fdce5558a92238d2a67d46c0a766faf8ce7fbdc93ce
// Regression case GARD-078, compiled from qa/regression/cases/garden/GARD-078.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-078) and re-stamp the hash below.
// case-sha256: <filled in by stamp>
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

type Planting = { id: number; cropName: string; shapeType: string; geometry: { width?: number; length?: number } };
type Bed = { id: number; name: string; plantings: Planting[] };

test("GARD-078: Fill bed creates one planting area covering the whole bed, and it survives a reload", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-fill-bed");
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  const res = await api.send("POST", `/api/Garden/${garden.id}/beds`, {
    name: "Alpha Bed", shapeType: "rectangle", geometry: { width: 4, length: 3 }, sunlightHours: 6, positionX: 0, positionY: 0, rotationDeg: 0,
  });
  expect(res.status()).toBe(201);
  const read = async (): Promise<Bed[]> => {
    const r = await api.get(`/api/Garden/${garden.id}/beds`);
    expect(r.status()).toBe(200);
    return await r.json();
  };

  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  await page.getByLabel("Alpha Bed").locator("rect").first().click();
  const panel = page.getByTestId("bed-details-panel");
  await expect(panel.getByTestId("planting-section")).toBeVisible();
  const list = panel.getByTestId("planting-list");

  await test.step("1. Choose Garden Assistant, click Alpha Bed and look at the Plantings section before picking a crop", async () => {
    await expect(panel.getByRole("button", { name: "Fill bed" })).toBeDisabled();
    await shot(page, "no crop picked");
  });

  await test.step("2. Search tom and choose Tomato", async () => {
    await panel.getByLabel("Search crops").fill("tom");
    await page.getByRole("option", { name: "Tomato" }).click();
    await expect(panel.getByLabel("Search crops")).toHaveValue("Tomato");
    await expect(panel.getByRole("button", { name: "Fill bed" })).toBeEnabled();
    await shot(page, "Tomato picked");
  });

  await test.step("3. Press Fill bed", async () => {
    await panel.getByRole("button", { name: "Fill bed" }).click();
    await expect(list).toContainText("Tomato");
    await expect(list.locator("[data-testid^='planting-row-']")).toHaveCount(1);
    await expect(list).toContainText(/\d+ plants/);
    await expect.poll(async () => (await read())[0].plantings.map((p) => `${p.cropName}:${p.shapeType}:${p.geometry.width}x${p.geometry.length}`)).toEqual(["Tomato:rectangle:4x3"]);
    await shot(page, "bed filled with Tomato");
  });

  await test.step("4. Reload the page (the garden stays open) and click Alpha Bed", async () => {
    await page.reload();
    await page.getByLabel("Alpha Bed").locator("rect").first().click();
    await expect(panel.getByTestId("planting-list")).toContainText("Tomato");
    await shot(page, "area still there after reload");
  });
});
