// case-sha256: e6e79bc31ad3dd4e072f9a204ddf05c7de53686cd74a50e2126d58c96ab6b113
// Regression case GARD-075, compiled from qa/regression/cases/garden/GARD-075.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-075) and re-stamp the hash below.
// case-sha256: <filled in by stamp>
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

const setup = async (request: any) => {
  const user = await newUser(request, "reg-tinted");
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  const res = await api.send("POST", `/api/Garden/${garden.id}/beds`, {
    name: "Alpha Bed", shapeType: "rectangle", geometry: { width: 6, length: 6 }, sunlightHours: 6, positionX: 0, positionY: 0, rotationDeg: 0,
  });
  expect(res.status()).toBe(201);
  const bed = await res.json();
  const crops = await api.get("/api/Crop?search=Radish");
  expect(crops.status()).toBe(200);
  const cropId = ((await crops.json()) as Array<{ id: number; name: string }>).find((c) => c.name === "Radish")!.id;
  const p = await api.send("POST", `/api/Garden/${garden.id}/beds/${bed.id}/plantings`, {
    cropTypeId: cropId, shapeType: "rectangle", geometry: { width: 5, length: 5, x: 0, y: 0 },
  });
  expect(p.status()).toBe(201);
  return { user, bedId: bed.id as number };
};

test("GARD-075: A very large planting area is drawn as a tinted fill instead of thousands of plant sprites", async ({ page, request, shot }) => {
  const { user, bedId } = await setup(request);
  await loginUi(page, user);
  const readout = page.getByLabel("Zoom level");
  const level = async () => parseFloat((await readout.innerText()).replace("%", ""));
  let initial = 0;

  await test.step("1. On Home, choose Garden Assistant", async () => {
    await page.getByText("Garden Assistant", { exact: true }).click();
    await expect(page.getByTestId(`bed-plants-tinted-${bedId}`)).toBeVisible();
    await expect(page.getByTestId(`bed-plants-${bedId}`)).toHaveCount(0);
    initial = await level();
    await shot(page, "tinted fill, no sprites");
  });

  await test.step("2. Press Zoom in on the toolbar", async () => {
    await page.getByRole("button", { name: "Zoom in" }).click();
    await expect.poll(level).toBeGreaterThan(initial);
    await expect(page.getByTestId(`bed-plants-tinted-${bedId}`)).toBeVisible();
    await shot(page, "zoomed in, still tinted");
  });
});
