// case-sha256: 4bb87e6d0988452c7d7665c98bbecf822c5b091f22d0f88d14aee1a04372f0f0
// Regression case FARM-007, compiled from qa/regression/cases/farms/FARM-007.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case FARM-007) and re-stamp the hash below.
// case-sha256: <filled in by stamp>
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("FARM-007: A user who already has a farm can create another from the user menu and becomes its admin", async ({
  page,
  request,
  shot,
}) => {
  const user = await newUser(request, "reg-create");
  const existing = await createFarm(request, user);
  const newName = `Created Farm ${Date.now().toString(36)}`;

  // Precondition: address lookup answered locally instead of by Nominatim.
  await page.route("https://nominatim.openstreetmap.org/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify([{ lat: "40.0", lon: "-75.0", display_name: "Regression Town, Testland" }]),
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

  await test.step("2. Enter a new Farm Name and a City, and wait for the address to be located", async () => {
    await page.getByLabel(/^Farm Name/).fill(newName);
    await page.getByLabel(/^City/).fill("Regression Town");

    await expect(page.getByRole("alert").filter({ hasText: "Located: Regression Town, Testland" })).toBeVisible();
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
    expect(farms).toHaveLength(2);
    expect(farms.find((f) => f.name === newName)?.roleName).toBe("Admin");
    await shot(page, "home names the new farm");
  });
});
