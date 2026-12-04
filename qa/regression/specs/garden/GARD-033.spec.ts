// case-sha256: 8186ac05f0c368e9459d48b7658d39fe99de386e47247257da3ccf1fa3a408fa
// case-sha256: x
// Regression case GARD-033, compiled from qa/regression/cases/garden/GARD-033.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-033) and re-stamp the hash below.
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

const circle = { name: "Round Bed", shapeType: "circle", geometry: { radius: 1 }, sunlightHours: 6, positionX: 0, positionY: 0, rotationDeg: 0 };

test("GARD-033: Dragging the radius handle of a circle bed resizes it and the new radius is saved", async ({ page, request, shot }) => {
  const { user, read } = await setup(request, "reg-garden-radius", circle);
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const panel = page.getByTestId("bed-details-panel");
  const handle = page.getByRole("button", { name: "Resize radius" });

  await test.step("1. Choose Garden Assistant and click Round Bed", async () => {
    await page.getByLabel("Round Bed").first().click();
    await expect(handle).toBeVisible();
    await shot(page, "radius handle");
  });

  await test.step("2. Drag the Resize radius handle 60 px further out and release", async () => {
    const box = (await handle.boundingBox())!;
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 60, cy, { steps: 10 });
    await page.mouse.up();
    await expect(panel.getByTestId("bed-save-status")).toHaveText("Saved");
    await expect.poll(async () => (await read())[0].geometry.radius).toBeGreaterThan(1);
    await shot(page, "larger radius");
  });
});
