// case-sha256: 4eb66b24064cb5dddae3856bbed6f47fbec125e389f227d82193ed509621e83b
// Regression case FARM-006, compiled from qa/regression/cases/farms/FARM-006.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case FARM-006) and re-stamp the hash below.
// case-sha256: <filled in by stamp>
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("FARM-006: A user who is not a farm admin cannot edit a farm", async ({ page, request, shot }) => {
  const admin = await newUser(request, "reg-admin");
  const farm = await createFarm(request, admin);
  const outsider = await newUser(request, "reg-outsider");
  await loginUi(page, outsider);

  await test.step("1. Sign in as the user with no farm and go directly to /edit-farm", async () => {
    await page.goto("/edit-farm");

    await expect(page.getByRole("heading", { name: "Edit Farm" })).toBeVisible();
    await expect(page.getByRole("alert").filter({ hasText: "Only a farm admin can edit the farm." })).toBeVisible();
    await expect(page.getByRole("button", { name: "Save Changes" })).toHaveCount(0);
    await shot(page, "admin-only message");
  });

  const payload = { name: "Hijacked", latitude: 10, longitude: 10 };

  await test.step("2. Call the farm update API for the farm as that user", async () => {
    expect((await apiAs(request, outsider).send("PUT", `/api/Farm/${farm.id}`, payload)).status()).toBe(403);

    const farms = (await (await apiAs(request, admin).get("/api/Farm")).json()) as Array<{ id: number | string; name: string }>;
    expect(farms.find((f) => String(f.id) === String(farm.id))?.name).toBe(farm.name);
  });

  await test.step("3. Call the farm update API for the farm with no sign-in", async () => {
    const anonymous = apiAs(request, { ...outsider, token: "" });
    const response = await anonymous.send("PUT", `/api/Farm/${farm.id}`, payload);
    expect(response.status()).toBe(401);
  });
});
