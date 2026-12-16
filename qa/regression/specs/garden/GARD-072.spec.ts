// case-sha256: c4e7b431908cf54ce5f4aee1ace68234339dfafa28146be9ec733210675d982b
// Regression case GARD-072, compiled from qa/regression/cases/garden/GARD-072.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-072) and re-stamp the hash below.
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

test("GARD-072: Clicking corners with Draw polygon and pressing Enter saves a polygon planting area", async ({ page, request, shot }) => {
  const { user, read } = await setup(request, "reg-plant-poly");
  const panel = await openBed(page, user);

  await test.step("1. Pick Tomato and press Draw polygon", async () => {
    await pick(panel, page, "tom", "Tomato");
    await panel.getByRole("button", { name: "Draw polygon" }).click();
    await expect(panel.getByTestId("planting-draw-hint")).toContainText("Click each corner inside the bed, then click the first corner or press Enter to close.");
    await shot(page, "draw polygon active");
  });

  await test.step("2. Click three corners inside Alpha Bed", async () => {
    const box = (await page.getByLabel("Alpha Bed").locator("rect").first().boundingBox())!;
    for (const [fx, fy] of [[0.25, 0.25], [0.7, 0.3], [0.5, 0.75]]) {
      await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy);
    }
    await expect(page.getByTestId("planting-polygon-draft")).toBeVisible();
    await expect(panel.getByText("No planting areas yet", { exact: false })).toBeVisible();
    await shot(page, "polygon draft");
  });

  await test.step("3. Press Enter", async () => {
    await page.keyboard.press("Enter");
    await expect(panel.getByTestId("planting-list")).toContainText("Tomato");
    await expect.poll(async () => (await read())[0].plantings.map((p) => `${p.shapeType}:${p.geometry.vertices?.length}`)).toEqual(["polygon:3"]);
    await shot(page, "polygon area saved");
  });
});
