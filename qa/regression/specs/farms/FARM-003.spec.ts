// case-sha256: 6da3be29b39181ef30c9b52c68c37e9ed07b0f242414a79d2af6ddc988935772
// Regression case FARM-003, compiled from qa/regression/cases/farms/FARM-003.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case FARM-003) and re-stamp the hash below.
// case-sha256: <filled in by stamp>
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("FARM-003: A farm admin can see the farm's members with name, email and role", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-members");
  const farm = await createFarm(request, user);
  await loginUi(page, user);

  await test.step("1. Open the user menu and choose Farm Members", async () => {
    await page.getByRole("button", { name: "Open user menu" }).click();
    await page.getByRole("menuitem", { name: "Farm Members" }).click();

    await expect(page).toHaveURL(/\/farm-members$/);
    await expect(page.getByRole("heading", { name: `${farm.name} members` })).toBeVisible();
    for (const column of ["Name", "Email", "Role"]) {
      await expect(page.getByRole("columnheader", { name: column })).toBeVisible();
    }
    const row = page.getByRole("row").filter({ hasText: user.email });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText(`${user.firstName} ${user.lastName}`);
    await expect(row).toContainText("Admin");
    await expect(row.getByRole("button", { name: "Remove" })).toBeVisible();

    const response = await apiAs(request, user).get(`/api/Farm/${farm.id}/members`);
    expect(response.status()).toBe(200);
    const members: Array<{ email: string }> = await response.json();
    expect(members.map((m) => m.email)).toEqual([user.email]);
    await shot(page, "members table with name email role");
  });
});
