// case-sha256: 0f465e51379b78806e287fd91022d09c6db8ada14a952229c5bcc55bf6df7851
// case-sha256: x
// Regression case GARD-031, compiled from qa/regression/cases/garden/GARD-031.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-031) and re-stamp the hash below.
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

test("GARD-031: The details panel renames a bed and changes its sunlight, and the change is saved", async ({ page, request, shot }) => {
  const { user, read } = await setup(request, "reg-garden-details", rect);
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const panel = page.getByTestId("bed-details-panel");

  await test.step("1. Choose Garden Assistant and click Alpha Bed", async () => {
    await page.getByLabel("Alpha Bed").locator("rect").click();
    await expect(panel.getByLabel("Name")).toHaveValue("Alpha Bed");
    await shot(page, "details panel");
  });

  await test.step("2. Replace the Name with Renamed Bed and press Enter", async () => {
    await panel.getByLabel("Name").fill("Renamed Bed");
    await panel.getByLabel("Name").press("Enter");
    await expect(panel.getByRole("heading", { name: "Renamed Bed" })).toBeVisible();
    await expect(page.getByLabel("Renamed Bed")).toBeVisible();
    await expect.poll(async () => (await read()).map((b) => b.name)).toEqual(["Renamed Bed"]);
    await shot(page, "renamed");
  });

  await test.step("3. Replace Sunlight hours with 8 and press Enter", async () => {
    await panel.getByLabel("Sunlight hours").fill("8");
    await panel.getByLabel("Sunlight hours").press("Enter");
    await expect(panel.getByText("Sunlight: 8 hours")).toBeVisible();
    await expect(panel.getByTestId("bed-save-status")).toHaveText("Saved");
    await expect.poll(async () => (await read())[0].sunlightHours).toBe(8);
    await shot(page, "sunlight saved");
  });
});
