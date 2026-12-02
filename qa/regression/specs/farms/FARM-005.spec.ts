// case-sha256: 2654d13751dba6f6d8a7c5379291b41a17e46edcbdca686faf474913288eff99
// Regression case FARM-005, compiled from qa/regression/cases/farms/FARM-005.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case FARM-005) and re-stamp the hash below.
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("FARM-005: A user who is not a farm admin cannot manage farm members", async ({ page, request, shot }) => {
  const admin = await newUser(request, "reg-admin");
  const farm = await createFarm(request, admin);
  const outsider = await newUser(request, "reg-outsider");
  await loginUi(page, outsider);

  await test.step("1. Sign in as the user with no farm and open the user menu", async () => {
    await page.getByRole("button", { name: "Open user menu" }).click();

    await expect(page.getByRole("menuitem", { name: "Change Password" })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "Farm Members" })).toHaveCount(0);
    await shot(page, "menu without Farm Members");
  });

  await test.step("2. Go directly to /farm-members", async () => {
    await page.goto("/farm-members");

    await expect(page.getByRole("heading", { name: "Farm Members" })).toBeVisible();
    await expect(page.getByRole("alert").filter({ hasText: "Only a farm admin can manage members." })).toBeVisible();
    await expect(page.getByRole("table")).toHaveCount(0);
    await shot(page, "admin-only message");
  });

  await test.step("3. Call the members API for the farm as that user", async () => {
    const api = apiAs(request, outsider);
    const members = await apiAs(request, admin).get(`/api/Farm/${farm.id}/members`);
    expect(members.status()).toBe(200);
    const rolesResponse = await api.get("/api/FarmRoleTypes");
    expect(rolesResponse.status()).toBe(200);
    const roles: Array<{ id: number | string; name: string }> = await rolesResponse.json();
    const role = roles.find((r) => r.name !== "Admin") ?? roles[0];
    const [adminMember] = (await members.json()) as Array<{ userId: number; email: string }>;

    expect((await api.get(`/api/Farm/${farm.id}/members`)).status()).toBe(403);
    expect(
      (await api.send("PUT", `/api/Farm/${farm.id}/members/${adminMember.userId}`, { farmRoleTypeId: Number(role.id) })).status(),
    ).toBe(403);
    expect((await api.send("DELETE", `/api/Farm/${farm.id}/members/${adminMember.userId}`)).status()).toBe(403);

    const after = (await (await apiAs(request, admin).get(`/api/Farm/${farm.id}/members`)).json()) as Array<{ email: string }>;
    expect(after.map((m) => m.email)).toEqual([admin.email]);
  });
});
