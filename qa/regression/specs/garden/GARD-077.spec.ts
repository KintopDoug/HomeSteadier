// case-sha256: 0cd6b7a0d0d7a9bc305b375d54f82c375d801a6b8a2ac038797bb79c30b5423d
// Regression case GARD-077, compiled from qa/regression/cases/garden/GARD-077.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-077) and re-stamp the hash below.
// case-sha256: <filled in by stamp>
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

type Planting = { id: number; cropName: string; shapeType: string; geometry: { width?: number; length?: number } };
type Bed = { id: number; name: string; plantings: Planting[] };
const setup = async (request: any, label: string, seed = false) => {
  const user = await newUser(request, label);
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  const res = await api.send("POST", `/api/Garden/${garden.id}/beds`, {
    name: "Alpha Bed", shapeType: "rectangle", geometry: { width: 0.762, length: 1.2192 }, sunlightHours: 6, positionX: 0, positionY: 0, rotationDeg: 0,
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

test("GARD-077: Dragging a planting area from corner to corner of a bed whose width is not a whole number of grid steps covers the whole bed", async ({ page, request, shot }) => {
  const { user, read } = await setup(request, "reg-plant-corner");
  const panel = await openBed(page, user);
  const list = panel.getByTestId("planting-list");

  await test.step("1. Choose Garden Assistant, click Alpha Bed, pick Tomato and press Draw rectangle", async () => {
    await pick(panel, page, "tom", "Tomato");
    await panel.getByRole("button", { name: "Draw rectangle" }).click();
    await expect(panel.getByTestId("planting-draw-hint")).toHaveText("Drag inside the bed to draw a Tomato area. Esc cancels.");
    await shot(page, "Draw rectangle active");
  });

  await test.step("2. Drag from just inside the top-left corner to just inside the bottom-right corner", async () => {
    await dragInBed(page, 0.02, 0.02, 0.98, 0.98);
    await expect(list.locator("[data-testid^='planting-row-']")).toHaveCount(1);
    await expect(list).toContainText("Tomato");
    await expect.poll(async () => {
      const p = (await read())[0].plantings;
      return p.length === 1 ? `${p[0].shapeType}:${p[0].geometry.width}:${p[0].geometry.length}` : `count ${p.length}`;
    }).toBe("rectangle:0.762:1.2192");
    await shot(page, "planting area covers the whole bed");
  });
});
