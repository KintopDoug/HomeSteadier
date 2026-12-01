// Regression case AUTH-002, compiled from qa/regression/cases/auth/AUTH-002.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case AUTH-002) and re-stamp the hash below.
// case-sha256: 27c8d06846041707efaa2a946a0385d2f09ea8d51bbb06766be157b893ab7659
import { test, expect, newUser, createFarm } from "../../../fixtures";

test("AUTH-002: A registered user can sign in and sign out", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-session");
  const farm = await createFarm(request, user);

  await test.step("1. Sign in with the user's email and password", async () => {
    await page.goto("/login");
    await page.getByLabel(/^Email/).fill(user.email);
    await page.getByLabel(/^Password/).fill(user.password);
    await page.getByRole("button", { name: "Sign In" }).click();

    await expect(page).toHaveURL(/\/home$/);
    await expect(
      page.getByRole("heading", { name: `Welcome back, ${user.firstName}! (${farm.name})` }),
    ).toBeVisible();
    await shot(page, "signed in on home");
  });

  await test.step("2. Press Sign Out in the header", async () => {
    await page.getByRole("button", { name: "Sign Out" }).click();

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: "Sign In" })).toBeVisible();
    await shot(page, "back on sign-in after sign out");
  });

  await test.step("3. Go straight to /home without signing in again", async () => {
    await page.goto("/home");

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: "Sign In" })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Welcome back/ })).toHaveCount(0);
    await shot(page, "home redirects to sign-in");
  });
});
