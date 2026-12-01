// Regression case AUTH-001, compiled from qa/regression/cases/auth/AUTH-001.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case AUTH-001) and re-stamp the hash below.
// case-sha256: 90bfcea576bd319b5b8fb3a52633ab71d0df11d5540ed6c2a25823a73f4ea7fe
import { test, expect, newUserDetails } from "../../../fixtures";

test("AUTH-001: A new visitor can create an account", async ({ page, shot }) => {
  const user = newUserDetails("reg-signup");

  await test.step("1. Open the sign-up page", async () => {
    await page.goto("/register");
    await expect(page.getByRole("heading", { name: "Create Your Account" })).toBeVisible();
    await shot(page, "sign-up page");
  });

  await test.step("2. Fill in the form with new details and press Sign Up", async () => {
    await page.getByLabel(/^Email/).fill(user.email);
    await page.getByLabel(/^Password/).fill(user.password);
    await page.getByLabel(/^First Name/).fill(user.firstName);
    await page.getByLabel(/^Last Name/).fill(user.lastName);
    await page.getByRole("button", { name: "Sign Up" }).click();

    await expect(page).toHaveURL(/\/home$/);
    await expect(page.getByRole("heading", { name: "Create Your Farm" })).toBeVisible();
    await expect(page.getByRole("banner").getByText(user.email)).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign Out" })).toBeVisible();
    await shot(page, "home offers to create a farm");
  });
});
