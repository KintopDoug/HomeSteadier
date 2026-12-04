// case-sha256: 810a35c23c760ab65cdbeb4ec9389bdc66a3299c89bded6ec75b1e4043f442e2
// Regression case GARD-038, compiled from qa/regression/cases/garden/GARD-038.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-038) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-038: Only the selected bed shows its area, in the active unit system", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-area");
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

  const bed = page.getByLabel("Alpha Bed");
  const area = page.getByTestId(`bed-area-${bedId}`);

  await test.step("1. On Home, choose Garden Assistant", async () => {
    await page.getByText("Garden Assistant", { exact: true }).click();
    await expect(bed).toBeVisible();

    await expect(area).toHaveCount(0);
    await shot(page, "no area before selecting");
  });

  await test.step("2. Click Alpha Bed", async () => {
    const box = (await bed.locator("rect").boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);

    await expect(bed).toHaveAttribute("data-selected", "true");
    await expect(area).toHaveText("48.4 sq ft");
    await shot(page, "area in square feet");
  });

  await test.step("3. In the toolbar's Units group, press Metric", async () => {
    await page.getByRole("group", { name: "Units" }).getByRole("button", { name: "Metric" }).click();

    await expect(area).toHaveText("4.50 m²");
    await shot(page, "area in square metres");
  });

  await test.step("4. Click an empty part of the canvas", async () => {
    const box = (await page.getByTestId("garden-canvas").boundingBox())!;
    await page.mouse.click(box.x + 20, box.y + box.height / 2);

    await expect(bed).toHaveAttribute("data-selected", "false");
    await expect(area).toHaveCount(0);
    await shot(page, "area gone after deselecting");
  });
});
