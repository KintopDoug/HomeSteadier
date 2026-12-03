// case-sha256: baa86aeae38ed0a79310f68d82dc8f94b058aaed1a4d96999867110d7f5f2fa1
// Regression case GARD-012, compiled from qa/regression/cases/garden/GARD-012.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-012) and re-stamp the hash below.
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

type Bed = { id: number; name: string; positionX: number; positionY: number; rotationDeg: number };
const setup = async (request: any, label: string, beds: Array<Record<string, unknown>>) => {
  const user = await newUser(request, label);
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  for (const bed of beds) {
    const res = await api.send("POST", `/api/Garden/${garden.id}/beds`, bed);
    expect(res.status()).toBe(201);
  }
  const read = async (): Promise<Bed[]> => {
    const res = await api.get(`/api/Garden/${garden.id}/beds`);
    expect(res.status()).toBe(200);
    return await res.json();
  };
  return { user, farm, api, garden, read };
};
const rect = (name: string, x: number, y: number, extra: Record<string, unknown> = {}) => ({
  name, shapeType: "rectangle", geometry: { width: 3, length: 1.5 }, sunlightHours: 6, positionX: x, positionY: y, rotationDeg: 0, ...extra,
});
const STEP = 0.1524;

test("GARD-012: Selecting a bed opens a details panel with its name, shape, dimensions and sunlight", async ({ page, request, shot }) => {
  const { user } = await setup(request, "reg-garden-details", [
    rect("Alpha Bed", 0, 0),
    { name: "Bravo Bed", shapeType: "circle", geometry: { radius: 1 }, sunlightHours: 4, positionX: 8, positionY: 4, rotationDeg: 0 },
  ]);
  await loginUi(page, user);
  const panel = page.getByTestId("bed-details-panel");

  await test.step("1. On Home, choose Garden Assistant", async () => {
    await page.getByText("Garden Assistant", { exact: true }).click();
    await expect(page.getByLabel("Alpha Bed")).toBeVisible();

    await expect(panel).toHaveCount(0);
    await shot(page, "no details panel");
  });

  await test.step("2. Click Alpha Bed", async () => {
    await page.getByLabel("Alpha Bed").locator("rect").click();

    await expect(panel.getByRole("heading", { name: "Alpha Bed" })).toBeVisible();
    await expect(panel.getByText("Shape: Rectangle")).toBeVisible();
    await expect(panel.getByText(`Dimensions: 9' 10" × 4' 11"`)).toBeVisible();
    await expect(panel.getByText("Sunlight: 6 hours")).toBeVisible();
    await shot(page, "rectangle bed details");
  });

  await test.step("3. Click Bravo Bed", async () => {
    await page.getByLabel("Bravo Bed").locator("circle").click();

    await expect(panel.getByRole("heading", { name: "Bravo Bed" })).toBeVisible();
    await expect(panel.getByText("Shape: Circle")).toBeVisible();
    await expect(panel.getByText(`Dimensions: 6' 7" diameter`)).toBeVisible();
    await expect(panel.getByText("Sunlight: 4 hours")).toBeVisible();
    await shot(page, "circle bed details");
  });
});
