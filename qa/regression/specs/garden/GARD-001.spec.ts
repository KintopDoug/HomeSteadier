// case-sha256: a83eddd7017134b6350611c46bfe9201c3bb113c1d0312ee3385cd53e4adb0f3
// Regression case GARD-001, compiled from qa/regression/cases/garden/GARD-001.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-001) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-001: A farm with no beds shows a prompt to draw the first bed", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-empty");
  const farm = await createFarm(request, user);
  await loginUi(page, user);

  await test.step("1. On Home, choose Garden Assistant", async () => {
    await page.getByText("Garden Assistant", { exact: true }).click();

    await expect(page).toHaveURL(/\/garden$/);
    await expect(page.getByRole("heading", { name: `${farm.name} garden` })).toBeVisible();
    await expect(page.getByText("This garden has no beds yet. Draw your first bed to get started.")).toBeVisible();
    await shot(page, "empty garden prompt");
  });

  await test.step("2. Look at the toolbar", async () => {
    await expect(page.getByRole("button", { name: "Zoom to bed" })).toBeDisabled();
    await shot(page, "zoom to bed disabled");
  });
});
