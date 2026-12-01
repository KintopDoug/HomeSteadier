// Regression case FARM-002, compiled from qa/regression/cases/farms/FARM-002.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case FARM-002) and re-stamp the hash below.
// case-sha256: ab2ded95c4611ebab2c9217e4345e8c7c4c4b784cf43924a18a738811cabda32
import { test, expect, newUser, createFarm, loginUi } from "../../../fixtures";

test("FARM-002: A user with two farms can choose and switch between them", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-switch");
  const first = await createFarm(request, user);
  const second = await createFarm(request, user);
  const welcome = (farmName: string) => `Welcome back, ${user.firstName}! (${farmName})`;

  await test.step("1. Sign in", async () => {
    await loginUi(page, user);

    await expect(page.getByRole("heading", { name: "Choose a Farm" })).toBeVisible();
    await expect(page.getByRole("button", { name: first.name })).toBeVisible();
    await expect(page.getByRole("button", { name: second.name })).toBeVisible();
    await shot(page, "farm picker shows both farms");
  });

  await test.step("2. Choose the first farm", async () => {
    await page.getByRole("button", { name: first.name }).click();

    await expect(page.getByRole("heading", { name: welcome(first.name) })).toBeVisible();
    await shot(page, "home names the first farm");
  });

  await test.step("3. Open the farm switcher in the header and choose the second farm", async () => {
    await page.getByRole("banner").getByRole("button", { name: first.name }).click();
    await page.getByRole("menuitem", { name: second.name }).click();

    await expect(page.getByRole("heading", { name: welcome(second.name) })).toBeVisible();
    await expect(page.getByRole("banner").getByRole("button", { name: second.name })).toBeVisible();
    await shot(page, "home and switcher name the second farm");
  });
});
