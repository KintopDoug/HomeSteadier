// case-sha256: d614e792972a949df5ada857a0187106d6ecffe886d32c4db07ec7324df35b2d
// Regression case GARD-015, compiled from qa/regression/cases/garden/GARD-015.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-015) and re-stamp the hash below.
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

type Bed = { id: number; name: string; positionX: number; positionY: number; rotationDeg: number };
const setup = async (request: any, label: string, beds: Array<Record<string, unknown>>) => {
  const user = await newUser(request, label);
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  for (const bed of beds) {
    const res = await api.send("POST", `/api/Garden/${garden.id}/beds`, bed);
    expect(res.status()).toBe(201);
  }
  const read = async (): Promise<Bed[]> => {
    const res = await api.get(`/api/Garden/${garden.id}/beds`);
    expect(res.status()).toBe(200);
    return await res.json();
  };
  return { user, farm, api, garden, read };
};
const rect = (name: string, x: number, y: number, extra: Record<string, unknown> = {}) => ({
  name, shapeType: "rectangle", geometry: { width: 3, length: 1.5 }, sunlightHours: 6, positionX: x, positionY: y, rotationDeg: 0, ...extra,
});
const STEP = 0.1524;

test("GARD-015: The rotation handle turns a bed in 15 degree steps, or freely while holding Shift", async ({ page, request, shot }) => {
  const { user, read } = await setup(request, "reg-garden-rotate", [rect("Alpha Bed", 0, 0)]);
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const bed = page.getByLabel("Alpha Bed");
  const panel = page.getByTestId("bed-details-panel");
  const handle = page.getByRole("button", { name: "Rotate bed" });

  let cx = 0, cy = 0;
  const dragHandleTo100 = async (shift: boolean) => {
    const hb = (await handle.boundingBox())!;
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
    await page.mouse.down();
    if (shift) await page.keyboard.down("Shift");
    const r = 150, a = (10 * Math.PI) / 180; // pointer angle 10° below the +x axis gives a rotation of 100°
    await page.mouse.move(cx + r * Math.cos(a), cy + r * Math.sin(a), { steps: 10 });
    await page.mouse.up();
    if (shift) await page.keyboard.up("Shift");
  };

  await test.step("1. On Home, choose Garden Assistant and click Alpha Bed", async () => {
    const box = (await bed.locator("rect").boundingBox())!;
    cx = box.x + box.width / 2;
    cy = box.y + box.height / 2;
    await bed.locator("rect").click();

    await expect(bed).toHaveAttribute("data-selected", "true");
    await expect(panel.getByText("Rotation: 0°")).toBeVisible();
    await expect(handle).toBeVisible();
    await shot(page, "bed selected with rotation handle");
  });

  await test.step("2. Drag the Rotate bed handle to about 100° and release", async () => {
    await dragHandleTo100(false);

    await expect(panel.getByText("Rotation: 105°")).toBeVisible();
    await expect(panel.getByTestId("bed-save-status")).toHaveText("Saved");
    await expect.poll(async () => (await read())[0].rotationDeg).toBe(105);
    await shot(page, "rotation snapped to 105°");
  });

  await test.step("3. Hold Shift and drag the Rotate bed handle to the same point, then release", async () => {
    // The bed is now at 105°, so its handle has moved; the bed's centre has not.
    await dragHandleTo100(true);

    await expect.poll(async () => Math.abs((await read())[0].rotationDeg - 100)).toBeLessThan(2);
    expect((await read())[0].rotationDeg).not.toBe(105);
    await shot(page, "rotation not snapped");
  });
});
