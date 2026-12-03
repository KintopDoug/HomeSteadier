// case-sha256: 91740027f133d983b41784b16e3bc75b9c490e907faaaf4232a12ba480b32dd5
// Regression case GARD-006, compiled from qa/regression/cases/garden/GARD-006.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-006) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-006: When saving the unit system fails, the garden shows an error and switches back", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-units-fail");
  await createFarm(request, user);
  await loginUi(page, user);

  // Precondition: every save of the unit system fails with a server error.
  await page.route("**/api/Users/Me/UnitSystem", (route) =>
    route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ message: "boom" }) }),
  );

  const units = page.getByRole("group", { name: "Units" });
  const imperial = units.getByRole("button", { name: "Imperial" });
  const metric = units.getByRole("button", { name: "Metric" });

  await test.step("1. On Home, choose Garden Assistant", async () => {
    await page.getByText("Garden Assistant", { exact: true }).click();

    await expect(imperial).toHaveAttribute("aria-pressed", "true");
    await shot(page, "imperial selected");
  });

  await test.step("2. Press Metric", async () => {
    await metric.click();

    await expect(page.getByRole("alert")).toBeVisible();
    await expect(imperial).toHaveAttribute("aria-pressed", "true");
    await expect(metric).toHaveAttribute("aria-pressed", "false");
    const me = await apiAs(request, user).get("/api/Auth/Me");
    expect(me.status()).toBe(200);
    expect((await me.json()).unitSystem).not.toBe("metric");
    await shot(page, "error shown and imperial restored");
  });
});
