// case-sha256: 829d6806aae8745c13891a65c8d6564a5a190d1c9e44df0d7f6a9565609f8bf5
// Regression case GARD-013, compiled from qa/regression/cases/garden/GARD-013.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-013) and re-stamp the hash below.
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

test("GARD-013: Dragging a bed moves it, snapped to the unit step, and the move is saved", async ({ page, request, shot }) => {
  const { user, read } = await setup(request, "reg-garden-move", [rect("Alpha Bed", 0, 0)]);
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const bed = page.getByLabel("Alpha Bed");
  const panel = page.getByTestId("bed-details-panel");

  await test.step("1. On Home, choose Garden Assistant and click Alpha Bed", async () => {
    await bed.locator("rect").click();

    await expect(bed).toHaveAttribute("data-selected", "true");
    await shot(page, "bed selected");
  });

  await test.step("2. Drag Alpha Bed from its centre 80 px to the right and 50 px down, then release", async () => {
    const box = (await bed.locator("rect").boundingBox())!;
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 80, cy + 50, { steps: 10 });
    await page.mouse.up();

    await expect(panel.getByTestId("bed-save-status")).toHaveText("Saved");
    const [saved] = await read();
    expect(saved.positionX).toBeGreaterThan(0);
    expect(saved.positionY).toBeGreaterThan(0);
    expect(Math.abs(saved.positionX / STEP - Math.round(saved.positionX / STEP))).toBeLessThan(0.02);
    expect(Math.abs(saved.positionY / STEP - Math.round(saved.positionY / STEP))).toBeLessThan(0.02);
    await shot(page, "bed moved and saved");
  });
});
