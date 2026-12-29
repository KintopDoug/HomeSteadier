// case-sha256: d5f3d3a25e6a5094e9cc149f7b55f16cc0581978e88de23d9dbd15396329b2fa
// Regression case GARD-081, compiled from qa/regression/cases/garden/GARD-081.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-081) and re-stamp the hash below.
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

test("GARD-081: Pressing Ctrl+V again pastes another copy one grid step further along", async ({ page, request, shot }) => {
  const { user, read, names } = await setup(request, "reg-copy-twice", { width: 3, length: 2 });
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  await selectAlpha(page);

  await test.step("1. Click Alpha Bed, then press Ctrl+C and Ctrl+V", async () => {
    await page.keyboard.press("Control+c");
    await page.keyboard.press("Control+v");
    await expect.poll(names).toEqual(["Alpha Bed", "Alpha Bed (copy)"]);
    const beds = await read();
    const copy = beds.find((b) => b.name === "Alpha Bed (copy)")!;
    expect(copy.positionX).toBeCloseTo(FOOT, 3);
    expect(copy.positionY).toBeCloseTo(FOOT, 3);
    await shot(page, "first copy");
  });

  await test.step("2. Press Ctrl+V again", async () => {
    await page.keyboard.press("Control+v");
    await expect.poll(async () => (await read()).length).toBe(3);
    const beds = await read();
    const copies = beds.filter((b) => b.name === "Alpha Bed (copy)");
    expect(copies).toHaveLength(2);
    const far = copies.reduce((a, b) => (b.positionX > a.positionX ? b : a));
    expect(far.positionX).toBeCloseTo(2 * FOOT, 3);
    expect(far.positionY).toBeCloseTo(2 * FOOT, 3);
    await shot(page, "second copy one step further");
  });
});
