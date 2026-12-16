// case-sha256: 50dff742e6c149e78bdd0adb969a71bd9cd6e2c53f3ea57d289341a825dc06f9
// Regression case GARD-071, compiled from qa/regression/cases/garden/GARD-071.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-071) and re-stamp the hash below.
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

test("GARD-071: Undo and Redo remove and bring back a drawn planting area", async ({ page, request, shot }) => {
  const { user, read } = await setup(request, "reg-plant-undo");
  const panel = await openBed(page, user);

  await test.step("1. Pick Tomato, press Draw rectangle and drag inside the bed", async () => {
    await pick(panel, page, "tom", "Tomato");
    await panel.getByRole("button", { name: "Draw rectangle" }).click();
    await dragInBed(page);
    await expect(panel.getByTestId("planting-list")).toContainText("Tomato");
    await expect.poll(async () => (await read())[0].plantings.length).toBe(1);
    await shot(page, "area drawn");
  });

  await test.step("2. Press Undo", async () => {
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(panel.getByText("No planting areas yet", { exact: false })).toBeVisible();
    await expect.poll(async () => (await read())[0].plantings.length).toBe(0);
    await shot(page, "area undone");
  });

  await test.step("3. Press Redo", async () => {
    await page.getByRole("button", { name: "Redo" }).click();
    await expect(panel.getByTestId("planting-list")).toContainText("Tomato");
    await expect.poll(async () => (await read())[0].plantings.map((p) => p.cropName)).toEqual(["Tomato"]);
    await shot(page, "area redone");
  });
});
