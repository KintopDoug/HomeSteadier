// case-sha256: b0c4f543f0aef26db9608c0755e5c426266f55ad208c3de41cb30953813f8ea4
// Regression case GARD-068, compiled from qa/regression/cases/garden/GARD-068.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-068) and re-stamp the hash below.
// case-sha256: <filled in by stamp>
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

type Planting = { id: number; cropName: string; shapeType: string; geometry: { vertices?: unknown[] } };
type Bed = { id: number; name: string; plantings: Planting[] };
const setup = async (request: any, label: string, seed = false) => {
  const user = await newUser(request, label);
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
  const cropId = async (name: string): Promise<number> => {
    const r = await api.get(`/api/Crop?search=${name}`);
    expect(r.status()).toBe(200);
    const crops = (await r.json()) as Array<{ id: number; name: string }>;
    return crops.find((c) => c.name === name)!.id;
  };
  const bedId = (await read())[0].id;
  if (seed) {
    const p = await api.send("POST", `/api/Garden/${garden.id}/beds/${bedId}/plantings`, {
      cropTypeId: await cropId("Tomato"), shapeType: "rectangle", geometry: { width: 3, length: 2, x: 0, y: 0 },
    });
    expect(p.status()).toBe(201);
  }
  return { user, api, garden, bedId, read, cropId };
};
const openBed = async (page: any, user: any) => {
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  await page.getByLabel("Alpha Bed").locator("rect").first().click();
  const panel = page.getByTestId("bed-details-panel");
  await expect(panel.getByTestId("planting-section")).toBeVisible();
  return panel;
};
const pick = async (panel: any, page: any, text: string, name: string) => {
  await panel.getByLabel("Search crops").fill(text);
  await page.getByRole("option", { name }).click();
  await expect(panel.getByLabel("Search crops")).toHaveValue(name);
};
const dragInBed = async (page: any, fx = 0.25, fy = 0.25, tx = 0.6, ty = 0.7) => {
  const box = (await page.getByLabel("Alpha Bed").locator("rect").first().boundingBox())!;
  await page.mouse.move(box.x + box.width * fx, box.y + box.height * fy);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * tx, box.y + box.height * ty, { steps: 8 });
  await page.mouse.up();
};

test("GARD-068: Dragging inside a bed with Draw rectangle saves a planting area that survives a reload", async ({ page, request, shot }) => {
  const { user, read } = await setup(request, "reg-plant-rect");
  const panel = await openBed(page, user);
  const list = panel.getByTestId("planting-list");

  await test.step("1. Choose Garden Assistant, click Alpha Bed, search tom and choose Tomato", async () => {
    await pick(panel, page, "tom", "Tomato");
    await expect(panel.getByRole("button", { name: "Draw rectangle" })).toBeEnabled();
    await shot(page, "Tomato picked");
  });

  await test.step("2. Press Draw rectangle, then drag inside Alpha Bed and release", async () => {
    await panel.getByRole("button", { name: "Draw rectangle" }).click();
    await dragInBed(page);
    await expect(list).toContainText("Tomato");
    await expect(list.locator("[data-testid^='planting-row-']")).toHaveCount(1);
    await expect(list).toContainText(/\d+ plants/);
    await expect(page.locator("rect[data-testid^='planting-']")).toHaveCount(1);
    await expect.poll(async () => (await read())[0].plantings.map((p) => `${p.cropName}:${p.shapeType}`)).toEqual(["Tomato:rectangle"]);
    await shot(page, "planting area drawn and listed");
  });

  await test.step("3. Reload the page (the garden stays open) and click Alpha Bed", async () => {
    await page.reload();
    await page.getByLabel("Alpha Bed").locator("rect").first().click();
    await expect(panel.getByTestId("planting-list")).toContainText("Tomato");
    await expect(page.locator("rect[data-testid^='planting-']")).toHaveCount(1);
    await shot(page, "planting area after reload");
  });
});
