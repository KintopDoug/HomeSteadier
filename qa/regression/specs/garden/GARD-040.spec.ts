// case-sha256: 6cf69341ba2b94cde2b46faac30189197c3eb6e5d9b9c7108c8b235152edd7ed
// Regression case GARD-040, compiled from qa/regression/cases/garden/GARD-040.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-040) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-040: The Grid setting survives a reload", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-gridpersist");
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

  await test.step("1. On Home, choose Garden Assistant, then press Grid to turn it off", async () => {
    await page.getByText("Garden Assistant", { exact: true }).click();
    await expect(grid).toHaveAttribute("aria-pressed", "true");
    await grid.click();

    await expect(grid).toHaveAttribute("aria-pressed", "false");
    await expect(lines).toHaveCount(0);
    await shot(page, "grid off");
  });

  await test.step("2. Reload the page", async () => {
    await page.reload();

    await expect(grid).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByTestId(`bed-dimension-${bedId}-width`)).toBeVisible();
    await expect(lines).toHaveCount(0);
    await shot(page, "grid still off after reload");
  });

  await test.step("3. Press Grid to turn it on, then reload the page", async () => {
    await grid.click();
    await expect(grid).toHaveAttribute("aria-pressed", "true");
    await page.reload();

    await expect(grid).toHaveAttribute("aria-pressed", "true");
    await expect(lines.first()).toBeAttached();
    await shot(page, "grid still on after reload");
  });
});
