// Regression case AUTH-003, compiled from qa/regression/cases/auth/AUTH-003.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case AUTH-003) and re-stamp the hash below.
// case-sha256: 5aa98f695210751561887dce5a82efd1b6fbe7a6a407ce3ea03fff5ba46b0ae1
import { test, expect, newUser } from "../../../fixtures";

test("AUTH-003: Signing in with the wrong password is refused", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-badpw");

  await test.step("1. Sign in with the right email and a wrong password", async () => {
    await page.goto("/login");
    await page.getByLabel(/^Email/).fill(user.email);
    await page.getByLabel(/^Password/).fill(`${user.password}-wrong`);
    await page.getByRole("button", { name: "Sign In" }).click();

    await expect(page.getByRole("alert")).toHaveText("Invalid email or password.");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: "Sign In" })).toBeVisible();
    await shot(page, "wrong password refused");
  });

  await test.step("2. Correct the password and press Sign In again", async () => {
    await page.getByLabel(/^Password/).fill(user.password);
    await page.getByRole("button", { name: "Sign In" }).click();

    await expect(page).toHaveURL(/\/home$/);
    await expect(page.getByRole("heading", { name: "Create Your Farm" })).toBeVisible();
    await shot(page, "signed in with the right password");
  });
});
