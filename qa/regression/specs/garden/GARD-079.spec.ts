// case-sha256: aabd4fee9634c857a7598b8d07edde0efda91b2012981fad519f6bb87a687463
// Regression case GARD-079, compiled from qa/regression/cases/garden/GARD-079.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-079) and re-stamp the hash below.
// case-sha256: <filled in by stamp>
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

type Planting = { cropName: string; shapeType: string; geometry: { vertices?: Array<{ x: number; y: number }> } };
type Bed = { id: number; name: string; plantings: Planting[] };
const RADIUS = 1.234567;

test("GARD-079: Fill bed on a circle bed saves a planting area without an error", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-fill-circle");
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  const res = await api.send("POST", `/api/Garden/${garden.id}/beds`, {
    name: "Alpha Bed", shapeType: "circle", geometry: { radius: RADIUS }, sunlightHours: 6, positionX: 0, positionY: 0, rotationDeg: 0,
  });
  expect(res.status()).toBe(201);
  const read = async (): Promise<Bed[]> => {
    const r = await api.get(`/api/Garden/${garden.id}/beds`);
    expect(r.status()).toBe(200);
    return await r.json();
  };

  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  await page.getByLabel("Alpha Bed").first().click();
  const panel = page.getByTestId("bed-details-panel");
  await expect(panel.getByTestId("planting-section")).toBeVisible();

  await test.step("1. Choose Garden Assistant, click Alpha Bed, pick Tomato in Search crops and press Fill bed", async () => {
    await panel.getByLabel("Search crops").fill("tom");
    await page.getByRole("option", { name: "Tomato" }).click();
    await expect(panel.getByLabel("Search crops")).toHaveValue("Tomato");
    await panel.getByRole("button", { name: "Fill bed" }).click();
    await expect(panel.getByTestId("planting-list")).toContainText("Tomato");
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect.poll(async () => (await read())[0].plantings.length).toBe(1);
    const planting = (await read())[0].plantings[0];
    expect(planting.cropName).toBe("Tomato");
    const vertices = planting.geometry.vertices!;
    expect(vertices.length).toBeGreaterThanOrEqual(24);
    for (const v of vertices) expect(v.x * v.x + v.y * v.y).toBeLessThanOrEqual(RADIUS * RADIUS);
    await shot(page, "circle bed filled, no error");
  });
});
