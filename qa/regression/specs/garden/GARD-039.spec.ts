// case-sha256: f71f02957e0304f90045e2fa772d7ed11c844699ac941e0415088e08a808755f
// Regression case GARD-039, compiled from qa/regression/cases/garden/GARD-039.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-039) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-039: The Grid toggle shows and hides a grid inside beds, and it is on by default", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-grid");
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
  const lines = page.getByTestId(`bed-grid-${bedId}`).locator("line");

  await test.step("1. On Home, choose Garden Assistant", async () => {
    await page.getByText("Garden Assistant", { exact: true }).click();

    await expect(grid).toHaveAttribute("aria-pressed", "true");
    await expect(lines.first()).toBeAttached();
    await shot(page, "grid shown by default");
  });

  await test.step("2. Press Grid", async () => {
    await grid.click();

    await expect(grid).toHaveAttribute("aria-pressed", "false");
    await expect(lines).toHaveCount(0);
    await shot(page, "grid hidden");
  });

  await test.step("3. Press Grid again", async () => {
    await grid.click();

    await expect(grid).toHaveAttribute("aria-pressed", "true");
    await expect(lines.first()).toBeAttached();
    await shot(page, "grid shown again");
  });
});
