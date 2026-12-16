// case-sha256: 5c2ae61bb2072b2767df8f6a1f39e3ed1131495e418c7b5699e754834e26ca6c
// Regression case GARD-074, compiled from qa/regression/cases/garden/GARD-074.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-074) and re-stamp the hash below.
// case-sha256: <filled in by stamp>
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

const setup = async (request: any) => {
  const user = await newUser(request, "reg-sprites");
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  const res = await api.send("POST", `/api/Garden/${garden.id}/beds`, {
    name: "Alpha Bed", shapeType: "rectangle", geometry: { width: 4, length: 3 }, sunlightHours: 6, positionX: 0, positionY: 0, rotationDeg: 0,
  });
  expect(res.status()).toBe(201);
  const bed = await res.json();
  const crops = await api.get("/api/Crop?search=Corn");
  expect(crops.status()).toBe(200);
  const cropId = ((await crops.json()) as Array<{ id: number; name: string }>).find((c) => c.name === "Corn")!.id;
  const p = await api.send("POST", `/api/Garden/${garden.id}/beds/${bed.id}/plantings`, {
    cropTypeId: cropId, shapeType: "rectangle", geometry: { width: 1, length: 1, x: 0, y: 0 },
  });
  expect(p.status()).toBe(201);
  return { user, bedId: bed.id as number };
};

test("GARD-074: A 1 m by 1 m planting area of a 12 in crop is drawn as nine plants and the panel says 9 plants", async ({ page, request, shot }) => {
  const { user, bedId } = await setup(request);
  await loginUi(page, user);

  await test.step("1. On Home, choose Garden Assistant", async () => {
    await page.getByText("Garden Assistant", { exact: true }).click();
    const plants = page.getByTestId(`bed-plants-${bedId}`);
    await expect(plants).toHaveAttribute("data-plant-count", "9");
    await expect(plants.locator("use")).toHaveCount(9);
    await shot(page, "nine plant sprites");
  });

  await test.step("2. Click Alpha Bed", async () => {
    await page.getByLabel("Alpha Bed").locator("rect").first().click();
    const list = page.getByTestId("bed-details-panel").getByTestId("planting-list");
    await expect(list.locator("[data-testid^='planting-row-']")).toHaveCount(1);
    await expect(list).toContainText("Corn");
    await expect(list).toContainText("9 plants");
    await shot(page, "planting list says 9 plants");
  });
});
