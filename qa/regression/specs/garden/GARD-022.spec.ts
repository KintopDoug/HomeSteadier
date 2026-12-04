// case-sha256: 95f62ddb340b1455441b741627750116566e20dab871998eb1e25ef6af5f0c8b
// Regression case GARD-022, compiled from qa/regression/cases/garden/GARD-022.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-022) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-022: Scrolling the mouse wheel over the garden zooms it without scrolling the page", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-wheel");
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
  let zoomedIn = 0;

  await test.step("1. On Home, choose Garden Assistant, and note the zoom level", async () => {
    await page.getByText("Garden Assistant", { exact: true }).click();
    await expect(page.getByLabel("Rect Bed")).toBeVisible();
    await expect(readout).toHaveText(/%$/);
    initial = await level();
    await shot(page, "garden at its starting zoom");
  });

  const canvas = (await page.getByTestId("garden-canvas").boundingBox())!;

  await test.step("2. Scroll the mouse wheel up over the middle of the garden canvas", async () => {
    await page.mouse.move(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2);
    await page.mouse.wheel(0, -300);

    await expect.poll(level).toBeGreaterThan(initial);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    zoomedIn = await level();
    await shot(page, "zoomed in by the wheel, page not scrolled");
  });

  await test.step("3. Scroll the mouse wheel down over the canvas twice", async () => {
    await page.mouse.wheel(0, 300);
    await page.mouse.wheel(0, 300);

    await expect.poll(level).toBeLessThan(zoomedIn);
    await shot(page, "zoomed out by the wheel");
  });
});
