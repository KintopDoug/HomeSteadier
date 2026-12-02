// case-sha256: 71c3216dc0f2ca68668169ac6f1af3fae39a7bd3cb3f19f278bf222a49775246
// Regression case FARM-007, compiled from qa/regression/cases/farms/FARM-007.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case FARM-007) and re-stamp the hash below.
// case-sha256: <filled in by stamp>
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("FARM-007: A user with a farm can create another farm from the user menu and becomes its admin", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-create");
  const existing = await createFarm(request, user);
  const newName = `${existing.name} second`;

  // Precondition: the address lookup is answered locally.
  await page.route("https://nominatim.openstreetmap.org/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify([{ lat: "40.0", lon: "-75.0", display_name: "Regression Test Place" }]),
    }),
  );

  await loginUi(page, user);
  await expect(page.getByRole("heading", { name: `Welcome back, ${user.firstName}! (${existing.name})` })).toBeVisible();

  await test.step("1. Open the user menu and choose Create Farm", async () => {
    await page.getByRole("button", { name: "Open user menu" }).click();
    await page.getByRole("menuitem", { name: "Create Farm" }).click();

    await expect(page).toHaveURL(/\/create-farm$/);
    await expect(page.getByRole("heading", { name: "Create Your Farm" })).toBeVisible();
    await shot(page, "create farm form");
  });

  await test.step("2. Fill in Farm Name and City", async () => {
    await page.getByLabel(/^Farm Name/).fill(newName);
    await page.getByLabel(/^City/).fill("Testville");

    await expect(page.getByRole("alert").filter({ hasText: "Located: Regression Test Place" })).toBeVisible();
    await shot(page, "address located");
  });

  await test.step("3. Press Create Farm", async () => {
    await page.getByRole("button", { name: "Create Farm" }).click();

    await expect(page).toHaveURL(/\/home$/);
    await expect(page.getByRole("heading", { name: `Welcome back, ${user.firstName}! (${newName})` })).toBeVisible();
    await expect(page.getByRole("banner").getByRole("button", { name: newName })).toBeVisible();

    const response = await apiAs(request, user).get("/api/Farm");
    expect(response.status()).toBe(200);
    const farms: Array<{ name: string; roleName?: string }> = await response.json();
    expect(farms.map((f) => f.name)).toEqual(expect.arrayContaining([existing.name, newName]));
    expect(farms.find((f) => f.name === newName)?.roleName).toBe("Admin");
    await shot(page, "home names the new farm");
  });
});
