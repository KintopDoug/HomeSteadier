// case-sha256: 5afb4ab0478f30716667943921d9595343e069bfe3c322ef9479fec3e3c9b81d
// Regression case GARD-005, compiled from qa/regression/cases/garden/GARD-005.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-005) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-005: The garden toolbar switches between Imperial and Metric and the choice survives a reload", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-units");
  await createFarm(request, user);
  await loginUi(page, user);

  const units = page.getByRole("group", { name: "Units" });
  const imperial = units.getByRole("button", { name: "Imperial" });
  const metric = units.getByRole("button", { name: "Metric" });
  const imperialBar = page.getByText(/^[\d.]+ (ft|in)$/);
  const metricBar = page.getByText(/^[\d.]+ (m|cm)$/);

  await test.step("1. On Home, choose Garden Assistant", async () => {
    await page.getByText("Garden Assistant", { exact: true }).click();

    await expect(imperial).toHaveAttribute("aria-pressed", "true");
    await expect(metric).toHaveAttribute("aria-pressed", "false");
    await expect(imperialBar).toBeVisible();
    await shot(page, "imperial selected by default");
  });

  await test.step("2. Press Metric", async () => {
    const saved = page.waitForResponse((r) => r.url().includes("/api/Users/Me/UnitSystem") && r.request().method() === "PUT");
    await metric.click();

    await expect(metric).toHaveAttribute("aria-pressed", "true");
    await expect(imperial).toHaveAttribute("aria-pressed", "false");
    await expect(metricBar).toBeVisible();
    expect((await saved).status()).toBe(200);
    const me = await apiAs(request, user).get("/api/Auth/Me");
    expect(me.status()).toBe(200);
    expect((await me.json()).unitSystem).toBe("metric");
    await shot(page, "metric selected");
  });

  await test.step("3. Reload the page", async () => {
    await page.reload();

    await expect(metric).toHaveAttribute("aria-pressed", "true");
    await expect(metricBar).toBeVisible();
    await shot(page, "metric still selected after reload");
  });

  await test.step("4. Press Imperial", async () => {
    await imperial.click();

    await expect(imperial).toHaveAttribute("aria-pressed", "true");
    await expect(imperialBar).toBeVisible();
    await shot(page, "back on imperial");
  });
});
