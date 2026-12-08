// case-sha256: c4626e933008bfe116d95452061f63afc7f88821c56c5e505010e3a966896d0e
// Regression case GARD-032, compiled from qa/regression/cases/garden/GARD-032.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-032) and re-stamp the hash below.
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

const poly = {
  name: "Poly Bed", shapeType: "polygon", sunlightHours: 6, positionX: 0, positionY: 0, rotationDeg: 0,
  geometry: { vertices: [{ x: -1, y: -1 }, { x: 1, y: -1 }, { x: 1, y: 1 }, { x: -1, y: 1 }] },
};

test("GARD-032: Delete removes a selected polygon corner but never leaves fewer than three", async ({ page, request, shot }) => {
  const { user, read } = await setup(request, "reg-garden-polydel", poly);
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const panel = page.getByTestId("bed-details-panel");
  const corners = page.getByRole("button", { name: /^Corner \d$/ });

  await test.step("1. Choose Garden Assistant, click Poly Bed and click the Corner 1 handle", async () => {
    await page.getByLabel("Poly Bed").first().click();
    await expect(corners).toHaveCount(4);
    await page.getByRole("button", { name: "Corner 1" }).click();
    await shot(page, "four corners, one selected");
  });

  await test.step("2. Press Delete", async () => {
    await page.keyboard.press("Delete");
    await expect(corners).toHaveCount(3);
    await expect(panel.getByTestId(/^bed-polygon-side-/)).toHaveCount(3);
    await expect(panel.getByText("Side 3:", { exact: false })).toBeVisible();
    await expect(panel.getByText(/corners/)).toHaveCount(0);
    await expect.poll(async () => (await read())[0].geometry.vertices.length).toBe(3);
    await shot(page, "three corners");
  });

  await test.step("3. Click the Corner 1 handle and press Delete again", async () => {
    await page.getByRole("button", { name: "Corner 1" }).click();
    await page.keyboard.press("Delete");
    await expect(page.getByText("A polygon needs at least 3 corners.")).toBeVisible();
    await expect(corners).toHaveCount(3);
    expect((await read())[0].geometry.vertices).toHaveLength(3);
    await shot(page, "refusal");
  });
});
