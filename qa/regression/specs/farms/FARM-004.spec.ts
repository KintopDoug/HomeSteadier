// case-sha256: 11c7a400ea75832b4ae4d28efac332322bc684dfda1a37cf0d5427abc699b0a2
// Regression case FARM-004, compiled from qa/regression/cases/farms/FARM-004.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case FARM-004) and re-stamp the hash below.
// case-sha256: <filled in by stamp>
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("FARM-004: A farm's last admin cannot be removed", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-lastadmin");
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  await loginUi(page, user);

  const listMembers = async () => {
    const response = await api.get(`/api/Farm/${farm.id}/members`);
    expect(response.status()).toBe(200);
    return (await response.json()) as Array<{ email: string; userId: number; roleName: string }>;
  };

  await test.step("1. Open the user menu and choose Farm Members", async () => {
    await page.getByRole("button", { name: "Open user menu" }).click();
    await page.getByRole("menuitem", { name: "Farm Members" }).click();

    await expect(page.getByRole("row").filter({ hasText: user.email })).toHaveCount(1);
    await shot(page, "members table");
  });

  await test.step("2. Press Remove on your own row", async () => {
    await page.getByRole("row").filter({ hasText: user.email }).getByRole("button", { name: "Remove" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Remove member?")).toBeVisible();
    await expect(dialog).toContainText(user.email);
    await shot(page, "remove confirmation dialog");
  });

  await test.step("3. Confirm by pressing Remove in the dialog", async () => {
    await page.getByRole("dialog").getByRole("button", { name: "Remove" }).click();

    await expect(page.getByRole("alert").filter({ hasText: "A farm must keep at least one admin." })).toBeVisible();
    const row = page.getByRole("row").filter({ hasText: user.email });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText("Admin");
    const members = await listMembers();
    expect(members).toHaveLength(1);
    expect(members[0].email).toBe(user.email);
    expect(members[0].roleName).toBe("Admin");
    await shot(page, "error shown and row still listed");
  });

  await test.step("4. Try to demote the user through the API", async () => {
    const rolesResponse = await api.get("/api/FarmRoleTypes");
    expect(rolesResponse.status()).toBe(200);
    const roles: Array<{ id: number | string; name: string }> = await rolesResponse.json();
    const nonAdmin = roles.find((r) => r.name !== "Admin");
    expect(nonAdmin, "a non-admin role exists").toBeTruthy();
    const [member] = await listMembers();

    const response = await api.send("PUT", `/api/Farm/${farm.id}/members/${member.userId}`, {
      farmRoleTypeId: Number(nonAdmin!.id),
    });
    expect(response.status()).toBe(409);
    expect((await listMembers())[0].roleName).toBe("Admin");
  });
});
