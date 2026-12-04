// case-sha256: 07c0854ed38023df8eee73b5d3d7aa1c8a2f113725737afb94b1bd3897f77a39
// Regression case GARD-021, compiled from qa/regression/cases/garden/GARD-021.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-021) and re-stamp the hash below.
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

test("GARD-021: The rotation handle rotates a selected bed while the Circle tool is active", async ({ page, request, shot }) => {
  const { user, read } = await setup(request, "reg-garden-rotate-tool", [rect("Alpha Bed", 0, 0)]);
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const bed = page.getByLabel("Alpha Bed");
  const panel = page.getByTestId("bed-details-panel");
  const handle = page.getByRole("button", { name: "Rotate bed" });
  let cx = 0, cy = 0;

  await test.step("1. On Home, choose Garden Assistant, click Alpha Bed, then press Circle in the toolbar", async () => {
    const box = (await bed.locator("rect").boundingBox())!;
    cx = box.x + box.width / 2;
    cy = box.y + box.height / 2;
    await bed.locator("rect").click();
    await page.getByRole("group", { name: "Tool" }).getByRole("button", { name: "Circle" }).click();

    await expect(bed).toHaveAttribute("data-selected", "true");
    await expect(handle).toBeVisible();
    await shot(page, "rotation handle visible with the Circle tool");
  });

  await test.step("2. Drag the Rotate bed handle to the right of the bed's centre and release", async () => {
    const hb = (await handle.boundingBox())!;
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
    await page.mouse.down();
    await page.mouse.move(cx + 150, cy, { steps: 10 });
    await page.mouse.up();

    await expect(panel.getByText("Rotation: 90°")).toBeVisible();
    await expect(panel.getByTestId("bed-save-status")).toHaveText("Saved");
    await expect(panel.getByRole("heading", { name: "New bed" })).toHaveCount(0);
    await expect.poll(async () => (await read())[0].rotationDeg).toBe(90);
    expect(await read()).toHaveLength(1);
    await shot(page, "bed rotated to 90°");
  });
});
