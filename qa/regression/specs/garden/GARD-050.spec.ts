// case-sha256: e192c2075b75317fafc9f7c2d55e6deb22994d509e85922ff75a3730086650e3
// case-sha256: x
// Regression case GARD-050, compiled from qa/regression/cases/garden/GARD-050.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-050) and re-stamp the hash below.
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

test("GARD-050: An undo that cannot be applied is skipped with a message", async ({ page, request, shot }) => {
  const { user, api, garden, read } = await setup(request, "reg-undo-skip", true);
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const panel = page.getByTestId("bed-details-panel");

  await test.step("1. Click Alpha Bed, rename it to Herbs and press Enter", async () => {
    await page.getByLabel("Alpha Bed").locator("rect").first().click();
    await panel.getByLabel("Name").fill("Herbs");
    await panel.getByLabel("Name").press("Enter");
    await expect.poll(async () => (await read()).map((b) => b.name)).toEqual(["Herbs"]);
    await shot(page, "renamed");
  });

  await test.step("2. Delete the bed through the API, then press Undo", async () => {
    const [bed] = await read();
    const del = await api.send("DELETE", `/api/Garden/${garden.id}/beds/${bed.id}`);
    expect(del.status()).toBeLessThan(300);
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByTestId("history-message")).toContainText("Could not undo that step, so it was skipped");
    await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
    await shot(page, "skipped message");
  });
});
