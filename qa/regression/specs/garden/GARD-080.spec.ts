// case-sha256: b85e2c6410d30fe9fbbc38f71de530084f8dfbe7d2f26511257b85e3d1060a08
// Regression case GARD-080, compiled from qa/regression/cases/garden/GARD-080.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-080) and re-stamp the hash below.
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

test("GARD-080: Ctrl+C then Ctrl+V pastes a selected copy of the bed, one grid step over, and it survives a reload", async ({ page, request, shot }) => {
  const { user, read, names } = await setup(request, "reg-copy-basic", { width: 4, length: 3, rotationDeg: 30, sunlightHours: 7 });
  await loginUi(page, user);

  await test.step("1. Choose Garden Assistant and click Alpha Bed", async () => {
    await page.getByText("Garden Assistant", { exact: true }).click();
    await selectAlpha(page);
    await expect(page.getByLabel("Alpha Bed", { exact: true })).toHaveAttribute("data-selected", "true");
    await shot(page, "Alpha Bed selected");
  });

  await test.step("2. Press Ctrl+C, then Ctrl+V", async () => {
    await page.keyboard.press("Control+c");
    await page.keyboard.press("Control+v");
    await expect(page.getByLabel("Alpha Bed (copy)", { exact: true })).toHaveAttribute("data-selected", "true");
    await expect(page.getByLabel("Alpha Bed", { exact: true })).toHaveAttribute("data-selected", "false");
    await expect.poll(names).toEqual(["Alpha Bed", "Alpha Bed (copy)"]);
    const beds = await read();
    const orig = beds.find((b) => b.name === "Alpha Bed")!;
    const copy = beds.find((b) => b.name === "Alpha Bed (copy)")!;
    expect(copy.shapeType).toBe("rectangle");
    expect(copy.geometry.width).toBe(4);
    expect(copy.geometry.length).toBe(3);
    expect(copy.rotationDeg).toBe(30);
    expect(copy.sunlightHours).toBe(7);
    expect(copy.positionX - orig.positionX).toBeCloseTo(FOOT, 3);
    expect(copy.positionY - orig.positionY).toBeCloseTo(FOOT, 3);
    await shot(page, "copy pasted and selected");
  });

  await test.step("3. Reload the page (the garden stays open)", async () => {
    await page.reload();
    await expect(page.getByLabel("Alpha Bed", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Alpha Bed (copy)", { exact: true })).toBeVisible();
    await shot(page, "both beds after reload");
  });
});
