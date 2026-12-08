// case-sha256: eb2b0997293c1923877c5ba820761d386d65c35f54792c7f894b010b2078c5e7
// Regression case GARD-055, compiled from qa/regression/cases/garden/GARD-055.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-055) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

const rect = { name: "Alpha Bed", shapeType: "rectangle", geometry: { width: 3, length: 1.5 }, sunlightHours: 6, positionX: 0, positionY: 0, rotationDeg: 0 };

test("GARD-055: Pressing Delete while typing in the Name field or holding Ctrl does not ask to delete the bed", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-delkey-neg");
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  expect((await api.send("POST", `/api/Garden/${garden.id}/beds`, rect)).status()).toBe(201);
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const bed = page.getByTestId(/^garden-bed-/).first();
  const panel = page.getByTestId("bed-details-panel");
  const dialog = page.getByRole("dialog");

  await test.step("1. Click Alpha Bed, click into the Name field and press the Delete key", async () => {
    await bed.locator("rect").first().click();
    await panel.getByLabel("Name").click();
    await page.keyboard.press("Delete");
    await expect(dialog).toHaveCount(0);
    await shot(page, "no dialog from the Name field");
  });

  await test.step("2. Click Alpha Bed again, then press Delete while holding Ctrl", async () => {
    await bed.locator("rect").first().click();
    await page.keyboard.press("Control+Delete");
    await expect(dialog).toHaveCount(0);
    const r = await api.get(`/api/Garden/${garden.id}/beds`);
    expect(r.status()).toBe(200);
    expect((await r.json()).map((b: any) => b.name)).toEqual(["Alpha Bed"]);
    await shot(page, "no dialog with Ctrl held");
  });
});
