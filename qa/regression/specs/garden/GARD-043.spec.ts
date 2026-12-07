// case-sha256: e4ac3a5fb4f49e61b83e379b92fad2a6fe6112af7e85edda068166d4e71c2470
// Regression case GARD-043, compiled from qa/regression/cases/garden/GARD-043.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-043) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-043: The Snap grid setting survives a reload", async ({ page, request, shot }) => {

  const user = await newUser(request, "reg-garden-snappersist");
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

  const grid = page.getByRole("button", { name: "Grid", exact: true });
  const snap = page.getByRole("button", { name: "Snap grid", exact: true });
  const snapGrid = page.getByTestId("snap-grid");
  const lines = page.getByTestId(`bed-grid-${bedId}`).locator("line");

  await test.step("1. On Home, choose Garden Assistant, then press Snap grid to turn it off", async () => {
    await page.getByText("Garden Assistant", { exact: true }).click();
    await expect(snap).toHaveAttribute("aria-pressed", "true");
    await snap.click();

    await expect(snap).toHaveAttribute("aria-pressed", "false");
    await expect(snapGrid).toHaveCount(0);
    await shot(page, "snap grid off");
  });

  await test.step("2. Reload the page", async () => {
    await page.reload();

    await expect(snap).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByTestId(`bed-dimension-${bedId}-width`)).toBeVisible();
    await expect(snapGrid).toHaveCount(0);
    await shot(page, "snap grid still off after reload");
  });

  await test.step("3. Press Snap grid to turn it on, then reload the page", async () => {
    await snap.click();
    await expect(snap).toHaveAttribute("aria-pressed", "true");
    await page.reload();

    await expect(snap).toHaveAttribute("aria-pressed", "true");
    await expect(snapGrid).toHaveCount(1);
    await shot(page, "snap grid still on after reload");
  });
});
