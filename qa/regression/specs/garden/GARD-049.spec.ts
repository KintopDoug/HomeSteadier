// case-sha256: 63322217e201db707d9b9780b34155a311d4d27f395651d28f7cb64dcabc523d
// case-sha256: x
// Regression case GARD-049, compiled from qa/regression/cases/garden/GARD-049.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-049) and re-stamp the hash below.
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

test("GARD-049: Ctrl+Z is ignored while typing in a text field", async ({ page, request, shot }) => {
  const { user, read } = await setup(request, "reg-undo-field", true);
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const panel = page.getByTestId("bed-details-panel");
  const names = async () => (await read()).map((b) => b.name);

  await test.step("1. Click Alpha Bed, rename it to Herbs and press Enter", async () => {
    await page.getByLabel("Alpha Bed").locator("rect").first().click();
    await panel.getByLabel("Name").fill("Herbs");
    await panel.getByLabel("Name").press("Enter");
    await expect.poll(names).toEqual(["Herbs"]);
    await shot(page, "renamed");
  });

  await test.step("2. Click into the Name field and press Ctrl+Z", async () => {
    await panel.getByLabel("Name").click();
    await page.keyboard.press("Control+z");
    await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();
    expect(await names()).toEqual(["Herbs"]);
    await shot(page, "bed not undone");
  });
});
