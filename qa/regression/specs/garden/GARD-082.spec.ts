// case-sha256: 0369281a88770af4e1ce78efe68991bbff86a4068a20f1fa941143c696397dec
// Regression case GARD-082, compiled from qa/regression/cases/garden/GARD-082.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-082) and re-stamp the hash below.
// case-sha256: <filled in by stamp>
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

type Planting = { id: number; cropName: string; shapeType: string; geometry: { width?: number; length?: number } };
type Bed = { id: number; name: string; shapeType: string; geometry: { width?: number; length?: number }; sunlightHours: number; positionX: number; positionY: number; rotationDeg: number; plantings: Planting[] };
const FOOT = 0.3048;

const setup = async (request: any, label: string, bed: { width: number; length: number; rotationDeg?: number; sunlightHours?: number }, tomato = false) => {
  const user = await newUser(request, label);
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  const res = await api.send("POST", `/api/Garden/${garden.id}/beds`, {
    name: "Alpha Bed", shapeType: "rectangle", geometry: { width: bed.width, length: bed.length }, sunlightHours: bed.sunlightHours ?? 6, positionX: 0, positionY: 0, rotationDeg: bed.rotationDeg ?? 0,
  });
  expect(res.status()).toBe(201);
  const read = async (): Promise<Bed[]> => {
    const r = await api.get(`/api/Garden/${garden.id}/beds`);
    expect(r.status()).toBe(200);
    return await r.json();
  };
  if (tomato) {
    const bedId = (await read())[0].id;
    const c = await api.get("/api/Crop?search=Tomato");
    expect(c.status()).toBe(200);
    const cropTypeId = ((await c.json()) as Array<{ id: number; name: string }>).find((x) => x.name === "Tomato")!.id;
    const p = await api.send("POST", `/api/Garden/${garden.id}/beds/${bedId}/plantings`, { cropTypeId, shapeType: "rectangle", geometry: { width: 3, length: 2, x: 0, y: 0 } });
    expect(p.status()).toBe(201);
  }
  const names = async () => (await read()).map((b) => b.name).sort();
  const tomatoes = async (name: string) => (await read()).find((b) => b.name === name)?.plantings.map((p) => `${p.cropName}:${p.geometry.width}x${p.geometry.length}`);
  return { user, read, names, tomatoes };
};
const selectAlpha = async (page: any) => {
  await page.getByLabel("Alpha Bed", { exact: true }).locator("rect").first().click();
};

test("GARD-082: A pasted bed carries copies of the original's planting areas", async ({ page, request, shot }) => {
  const { user, names, tomatoes } = await setup(request, "reg-copy-plantings", { width: 4, length: 3 }, true);
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const list = page.getByTestId("bed-details-panel").getByTestId("planting-list");

  await test.step("1. Choose Garden Assistant and click Alpha Bed", async () => {
    await selectAlpha(page);
    await expect(list.locator("[data-testid^='planting-row-']")).toHaveCount(1);
    await expect(list).toContainText("Tomato");
    await shot(page, "original Tomato area");
  });

  await test.step("2. Press Ctrl+C, then Ctrl+V", async () => {
    await page.keyboard.press("Control+c");
    await page.keyboard.press("Control+v");
    await expect(page.getByLabel("Alpha Bed (copy)", { exact: true })).toHaveAttribute("data-selected", "true");
    await expect(list.locator("[data-testid^='planting-row-']")).toHaveCount(1);
    await expect(list).toContainText("Tomato");
    await expect.poll(names).toEqual(["Alpha Bed", "Alpha Bed (copy)"]);
    await expect.poll(() => tomatoes("Alpha Bed (copy)")).toEqual(["Tomato:3x2"]);
    expect(await tomatoes("Alpha Bed")).toEqual(["Tomato:3x2"]);
    await shot(page, "copy has its own Tomato area");
  });
});
