// Regression case FARM-001, compiled from qa/regression/cases/farms/FARM-001.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case FARM-001) and re-stamp the hash below.
// case-sha256: 421e48f473d01bfa26bb932c39ac16002a11f703a7f0dcbbbaffb04ab8028a38
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("FARM-001: A farm admin can rename their farm", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-rename");
  const farm = await createFarm(request, user);
  const newName = `${farm.name} renamed`;

  // Precondition: signed in, with the single farm active.
  await loginUi(page, user);
  await expect(page.getByRole("heading", { name: `Welcome back, ${user.firstName}! (${farm.name})` })).toBeVisible();

  await test.step("1. Open the user menu and choose Edit Farm", async () => {
    await page.getByRole("button", { name: "Open user menu" }).click();
    await page.getByRole("menuitem", { name: "Edit Farm" }).click();

    await expect(page).toHaveURL(/\/edit-farm$/);
    await expect(page.getByRole("heading", { name: "Edit Farm" })).toBeVisible();
    await expect(page.getByLabel(/^Farm Name/)).toHaveValue(farm.name);
    await shot(page, "edit farm form with current name");
  });

  await test.step("2. Change Farm Name and press Save Changes", async () => {
    await page.getByLabel(/^Farm Name/).fill(newName);
    await page.getByRole("button", { name: "Save Changes" }).click();

    await expect(page.getByRole("alert").filter({ hasText: "Farm details saved." })).toBeVisible();
    const response = await apiAs(request, user).get("/api/Farm");
    expect(response.status()).toBe(200);
    const farms: Array<{ id: number | string; name: string }> = await response.json();
    expect(farms.find((f) => String(f.id) === String(farm.id))?.name).toBe(newName);
    await shot(page, "farm details saved");
  });

  await test.step("3. Go to Home", async () => {
    await page.getByRole("banner").getByRole("link", { name: "Home", exact: true }).click();

    await expect(page).toHaveURL(/\/home$/);
    await expect(page.getByRole("heading", { name: `Welcome back, ${user.firstName}! (${newName})` })).toBeVisible();
    await shot(page, "home shows the new farm name");
  });
});
