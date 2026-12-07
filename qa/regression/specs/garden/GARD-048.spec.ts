// case-sha256: b27583f038e57880d441fde128ac4f5ff3bb55cee2c45c8a44ba8684879ae026
// case-sha256: x
// Regression case GARD-048, compiled from qa/regression/cases/garden/GARD-048.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-048) and re-stamp the hash below.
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

test("GARD-048: Ctrl+Z undoes and Ctrl+Shift+Z or Ctrl+Y redoes", async ({ page, request, shot }) => {
  const { user, read } = await setup(request, "reg-undo-keys", true);
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const panel = page.getByTestId("bed-details-panel");
  const names = async () => (await read()).map((b) => b.name);

  await test.step("1. Click Alpha Bed, rename it to Herbs, press Enter, then click empty canvas", async () => {
    await page.getByLabel("Alpha Bed").locator("rect").first().click();
    await panel.getByLabel("Name").fill("Herbs");
    await panel.getByLabel("Name").press("Enter");
    await expect.poll(names).toEqual(["Herbs"]);
    const box = (await page.getByTestId("garden-canvas").boundingBox())!;
    await page.mouse.click(box.x + 20, box.y + 20);
    await shot(page, "renamed, canvas focused");
  });

  await test.step("2. Press Ctrl+Z", async () => {
    await page.keyboard.press("Control+z");
    await expect.poll(names).toEqual(["Alpha Bed"]);
    await shot(page, "undone");
  });

  await test.step("3. Press Ctrl+Shift+Z", async () => {
    await page.keyboard.press("Control+Shift+Z");
    await expect.poll(names).toEqual(["Herbs"]);
    await shot(page, "redone");
  });

  await test.step("4. Press Ctrl+Z, then Ctrl+Y", async () => {
    await page.keyboard.press("Control+z");
    await expect.poll(names).toEqual(["Alpha Bed"]);
    await page.keyboard.press("Control+y");
    await expect.poll(names).toEqual(["Herbs"]);
    await shot(page, "redone with Ctrl+Y");
  });
});
