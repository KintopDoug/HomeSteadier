// case-sha256: 5b1bcee09f5a7502e57479f53c656020a8976c57c3bf2bf81f6894b421fea547
// case-sha256: x
// Regression case GARD-030, compiled from qa/regression/cases/garden/GARD-030.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-030) and re-stamp the hash below.
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

const setup = async (request: any, label: string, bed: Record<string, unknown>) => {
  const user = await newUser(request, label);
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  const res = await api.send("POST", `/api/Garden/${garden.id}/beds`, bed);
  expect(res.status()).toBe(201);
  const read = async (): Promise<any[]> => {
    const r = await api.get(`/api/Garden/${garden.id}/beds`);
    expect(r.status()).toBe(200);
    return await r.json();
  };
  return { user, read };
};
const rect = { name: "Alpha Bed", shapeType: "rectangle", geometry: { width: 3, length: 1.5 }, sunlightHours: 6, positionX: 0, positionY: 0, rotationDeg: 0 };

test("GARD-030: Deleting a bed asks for confirmation and removes it only when confirmed", async ({ page, request, shot }) => {
  const { user, read } = await setup(request, "reg-garden-delete", rect);
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const bed = page.getByLabel("Alpha Bed");
  const panel = page.getByTestId("bed-details-panel");
  const dialog = page.getByRole("dialog");

  await test.step("1. Choose Garden Assistant, click Alpha Bed and press Delete bed", async () => {
    await bed.locator("rect").click();
    await panel.getByRole("button", { name: "Delete bed" }).click();
    await expect(dialog.getByText("Delete Alpha Bed?")).toBeVisible();
    await shot(page, "confirmation dialog");
  });

  await test.step("2. Press Cancel", async () => {
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();
    await expect(bed).toBeVisible();
    expect((await read()).map((b) => b.name)).toEqual(["Alpha Bed"]);
    await shot(page, "bed kept");
  });

  await test.step("3. Press Delete bed again, then Delete in the dialog", async () => {
    await panel.getByRole("button", { name: "Delete bed" }).click();
    await dialog.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByLabel("Alpha Bed")).toHaveCount(0);
    await expect.poll(async () => (await read()).length).toBe(0);
    await shot(page, "bed deleted");
  });
});
