// case-sha256: b3049cf896480282603e7311f090ca73bbc470706dfe470797b114ca5685540c
// Regression case GARD-054, compiled from qa/regression/cases/garden/GARD-054.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-054) and re-stamp the hash below.
// case-sha256: x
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

test("GARD-054: Pressing Delete with a bed selected asks to delete it and removes it only when confirmed", async ({ page, request, shot }) => {
  const { user, read } = await setup(request, "reg-garden-delkey", rect);
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const bed = page.getByTestId(/^garden-bed-/).first();
  const dialog = page.getByRole("dialog");

  await test.step("1. Choose Garden Assistant, click Alpha Bed and press the Delete key", async () => {
    await bed.locator("rect").first().click();
    await page.keyboard.press("Delete");
    await expect(dialog.getByText("Delete Alpha Bed?")).toBeVisible();
    expect((await read()).map((b) => b.name)).toEqual(["Alpha Bed"]);
    await shot(page, "confirmation dialog");
  });

  await test.step("2. Press Cancel", async () => {
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();
    await expect(bed).toBeVisible();
    await shot(page, "bed kept");
  });

  await test.step("3. Press the Delete key again, then Delete in the dialog", async () => {
    await page.keyboard.press("Delete");
    await dialog.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByTestId(/^garden-bed-/)).toHaveCount(0);
    await expect.poll(async () => (await read()).length).toBe(0);
    await shot(page, "bed deleted");
  });
});
