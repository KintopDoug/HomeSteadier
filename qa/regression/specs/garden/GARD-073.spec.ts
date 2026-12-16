// case-sha256: 94530fd65e4ab201a2f44c9a747e9a1a349c9e21d4601220d516d5734802734c
// Regression case GARD-073, compiled from qa/regression/cases/garden/GARD-073.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-073) and re-stamp the hash below.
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

test("GARD-073: The panel warns when a planting area extends outside its bed", async ({ page, request, shot }) => {
  const { user, api, garden, bedId } = await setup(request, "reg-plant-warn", true);
  const panel = await openBed(page, user);

  await test.step("1. Choose Garden Assistant and click Alpha Bed", async () => {
    await expect(panel.getByTestId("planting-list")).toContainText("Tomato");
    await expect(panel.getByTestId("planting-list")).not.toContainText("outside bed");
    await expect(panel.getByTestId("planting-outside-warning")).toHaveCount(0);
    await shot(page, "no warning");
  });

  await test.step("2. Shrink the bed to 1 m by 1 m through the API, reload the page (the garden stays open) and click Alpha Bed", async () => {
    const res = await api.send("PUT", `/api/Garden/${garden.id}/beds/${bedId}`, {
      name: "Alpha Bed", shapeType: "rectangle", geometry: { width: 1, length: 1 }, sunlightHours: 6, positionX: 0, positionY: 0, rotationDeg: 0,
    });
    expect(res.status()).toBe(200);
    await page.reload();
    await page.getByLabel("Alpha Bed").locator("rect").first().click();
    await expect(panel.getByTestId("planting-outside-warning")).toHaveText("A planting area extends outside this bed. Move or delete it.");
    await expect(panel.getByTestId("planting-list")).toContainText("outside bed");
    await panel.getByTestId("planting-outside-warning").scrollIntoViewIfNeeded();
    await shot(page, "outside warning");
  });
});
