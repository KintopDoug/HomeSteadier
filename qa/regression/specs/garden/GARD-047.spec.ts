// case-sha256: 8197160625388717824f0790c16f1e2fc554df8f8320b1e246bb763660009377
// case-sha256: x
// Regression case GARD-047, compiled from qa/regression/cases/garden/GARD-047.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-047) and re-stamp the hash below.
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

test("GARD-047: Undoing a delete brings the bed back, and the delete dialog warns that crop links are not restored", async ({ page, request, shot }) => {
  const { user, read } = await setup(request, "reg-undo-delete", true);
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const panel = page.getByTestId("bed-details-panel");
  const dialog = page.getByRole("dialog");

  await test.step("1. Click Alpha Bed and press Delete bed", async () => {
    await page.getByLabel("Alpha Bed").locator("rect").first().click();
    await panel.getByRole("button", { name: "Delete bed" }).click();
    await expect(dialog.getByText("Undo can bring the bed back, but not its crop links.")).toBeVisible();
    await shot(page, "dialog warning");
  });

  await test.step("2. Press Delete in the dialog", async () => {
    await dialog.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByLabel("Alpha Bed")).toHaveCount(0);
    await expect.poll(async () => (await read()).length).toBe(0);
    await shot(page, "bed deleted");
  });

  await test.step("3. Press Undo", async () => {
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByLabel("Alpha Bed")).toBeVisible();
    await expect.poll(async () => (await read()).length).toBe(1);
    const bed = (await read())[0];
    expect(bed.name).toBe("Alpha Bed");
    expect(bed.shapeType).toBe("rectangle");
    expect(bed.geometry.width).toBeCloseTo(3, 3);
    expect(bed.geometry.length).toBeCloseTo(1.5, 3);
    expect(bed.sunlightHours).toBe(6);
    await shot(page, "bed restored");
  });
});
