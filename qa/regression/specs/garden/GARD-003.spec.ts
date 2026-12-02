// case-sha256: 0650d563556c7698b941356fbef1974a9e5eb09fb425de1a112e8d3716195a57
// Regression case GARD-003, compiled from qa/regression/cases/garden/GARD-003.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-003) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-003: The garden toolbar zooms in and out and shows the zoom level", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-zoom");
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  const created = await api.send("POST", `/api/Garden/${garden.id}/beds`, {
    name: "Rect Bed", shapeType: "rectangle", geometry: { width: 3, length: 1.5 },
    sunlightHours: 6, positionX: 0, positionY: 0, rotationDeg: 0,
  });
  expect(created.status()).toBe(201);
  await loginUi(page, user);

  const readout = page.getByLabel("Zoom level");
  const level = async () => parseFloat((await readout.innerText()).replace("%", ""));
  let initial = 0;

  await test.step("1. On Home, choose Garden Assistant, and note the zoom level", async () => {
    await page.getByText("Garden Assistant", { exact: true }).click();
    await expect(page.getByLabel("Rect Bed")).toBeVisible();
    await expect(readout).toHaveText(/%$/);
    initial = await level();
    await shot(page, "garden at its starting zoom");
  });

  await test.step("2. Press Zoom in", async () => {
    await page.getByRole("button", { name: "Zoom in" }).click();

    await expect.poll(level).toBeGreaterThan(initial);
    await shot(page, "zoomed in");
  });

  await test.step("3. Press Zoom out twice", async () => {
    await page.getByRole("button", { name: "Zoom out" }).click();
    await page.getByRole("button", { name: "Zoom out" }).click();

    await expect.poll(level).toBeLessThan(initial);
    await shot(page, "zoomed out");
  });

  await test.step("4. Press Zoom in several times, then Fit garden", async () => {
    for (let i = 0; i < 4; i++) await page.getByRole("button", { name: "Zoom in" }).click();
    await expect.poll(level).toBeGreaterThan(initial);
    await page.getByRole("button", { name: "Fit garden" }).click();

    await expect.poll(level).toBe(initial);
    await shot(page, "fit garden restores the starting zoom");
  });
});
