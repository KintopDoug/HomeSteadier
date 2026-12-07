// case-sha256: a7a3ac79b7b3fdac64b29484c9f8b51ef5b7fef1c363c6587f64384aa100592f
// case-sha256: x
// Regression case GARD-045, compiled from qa/regression/cases/garden/GARD-045.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-045) and re-stamp the hash below.
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

const setup = async (request: any, label: string, withBed: boolean) => {
  const user = await newUser(request, label);
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  if (withBed) {
    const res = await api.send("POST", `/api/Garden/${garden.id}/beds`, rect);
    expect(res.status()).toBe(201);
  }
  const read = async (): Promise<any[]> => {
    const r = await api.get(`/api/Garden/${garden.id}/beds`);
    expect(r.status()).toBe(200);
    return await r.json();
  };
  return { user, api, garden, read };
};
const rect = { name: "Alpha Bed", shapeType: "rectangle", geometry: { width: 3, length: 1.5 }, sunlightHours: 6, positionX: 0, positionY: 0, rotationDeg: 0 };

test("GARD-045: Undo and Redo revert and reapply a bed rename, and the toolbar buttons show what is available", async ({ page, request, shot }) => {
  const { user, read } = await setup(request, "reg-undo-rename", true);
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const undo = page.getByRole("button", { name: "Undo" });
  const redo = page.getByRole("button", { name: "Redo" });
  const panel = page.getByTestId("bed-details-panel");
  const names = async () => (await read()).map((b) => b.name);

  await test.step("1. Choose Garden Assistant", async () => {
    await expect(page.getByLabel("Alpha Bed")).toBeVisible();
    await expect(undo).toBeDisabled();
    await expect(redo).toBeDisabled();
    await shot(page, "both buttons disabled");
  });

  await test.step("2. Click Alpha Bed, rename it to Herbs and press Enter", async () => {
    await page.getByLabel("Alpha Bed").locator("rect").first().click();
    await panel.getByLabel("Name").fill("Herbs");
    await panel.getByLabel("Name").press("Enter");
    await expect.poll(names).toEqual(["Herbs"]);
    await expect(undo).toBeEnabled();
    await expect(redo).toBeDisabled();
    await shot(page, "renamed");
  });

  await test.step("3. Press Undo", async () => {
    await undo.click();
    await expect(page.getByLabel("Alpha Bed")).toBeVisible();
    await expect.poll(names).toEqual(["Alpha Bed"]);
    await expect(undo).toBeDisabled();
    await expect(redo).toBeEnabled();
    await shot(page, "undone");
  });

  await test.step("4. Press Redo", async () => {
    await redo.click();
    await expect.poll(names).toEqual(["Herbs"]);
    await expect(undo).toBeEnabled();
    await expect(redo).toBeDisabled();
    await shot(page, "redone");
  });
});
