// case-sha256: 2eb66c5082dff0d38e3e3082b877e122b710f8b8d64f46b168726691da46b11d
// Regression case GARD-037, compiled from qa/regression/cases/garden/GARD-037.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-037) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-037: A rectangle bed is labelled with its width and length in the active unit system", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-dimlabels");
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  const created = await api.send("POST", `/api/Garden/${garden.id}/beds`, {
    name: "Alpha Bed", shapeType: "rectangle", geometry: { width: 3, length: 1.5 },
    sunlightHours: 6, positionX: 0, positionY: 0, rotationDeg: 0,
  });
  expect(created.status()).toBe(201);
  const bedId = (await created.json()).id;
  await loginUi(page, user);

  const units = page.getByRole("group", { name: "Units" });
  const width = page.getByTestId(`bed-dimension-${bedId}-width`);
  const length = page.getByTestId(`bed-dimension-${bedId}-length`);

  await test.step("1. On Home, choose Garden Assistant", async () => {
    await page.getByText("Garden Assistant", { exact: true }).click();

    await expect(width).toHaveText(`9' 10"`);
    await expect(length).toHaveText(`4' 11"`);
    await shot(page, "imperial width and length labels");
  });

  await test.step("2. In the toolbar's Units group, press Metric", async () => {
    await units.getByRole("button", { name: "Metric" }).click();

    await expect(width).toHaveText("3.00 m");
    await expect(length).toHaveText("1.50 m");
    await shot(page, "metric width and length labels");
  });

  await test.step("3. Press Imperial", async () => {
    await units.getByRole("button", { name: "Imperial" }).click();

    await expect(width).toHaveText(`9' 10"`);
    await expect(length).toHaveText(`4' 11"`);
    await shot(page, "imperial labels again");
  });
});
