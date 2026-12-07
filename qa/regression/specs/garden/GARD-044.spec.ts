// case-sha256: 1369602022dd593f1a03f2f45068c3107d15004b44239525bbf807eb5504105b
// Regression case GARD-044, compiled from qa/regression/cases/garden/GARD-044.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-044) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-044: The Snap grid and Grid toggles work independently of each other", async ({ page, request, shot }) => {

  const user = await newUser(request, "reg-garden-snapindep");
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

  await test.step("1. On Home, choose Garden Assistant, then press Grid to turn it off", async () => {
    await page.getByText("Garden Assistant", { exact: true }).click();
    await expect(grid).toHaveAttribute("aria-pressed", "true");
    await grid.click();

    await expect(grid).toHaveAttribute("aria-pressed", "false");
    await expect(lines).toHaveCount(0);
    await expect(snap).toHaveAttribute("aria-pressed", "true");
    await expect(snapGrid).toHaveCount(1);
    await shot(page, "bed grid off, snap grid on");
  });

  await test.step("2. Press Snap grid to turn it off", async () => {
    await snap.click();

    await expect(grid).toHaveAttribute("aria-pressed", "false");
    await expect(snap).toHaveAttribute("aria-pressed", "false");
    await expect(lines).toHaveCount(0);
    await expect(snapGrid).toHaveCount(0);
    await shot(page, "both grids off");
  });

  await test.step("3. Press Grid to turn it on", async () => {
    await grid.click();

    await expect(grid).toHaveAttribute("aria-pressed", "true");
    await expect(lines.first()).toBeAttached();
    await expect(snap).toHaveAttribute("aria-pressed", "false");
    await expect(snapGrid).toHaveCount(0);
    await shot(page, "bed grid on, snap grid off");
  });
});
