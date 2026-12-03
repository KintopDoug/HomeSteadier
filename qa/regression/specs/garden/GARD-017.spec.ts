// case-sha256: ad1740961de4c483d9a89fcfccbe6d899d8136bfa2050891d87d36ef6366d820
// Regression case GARD-017, compiled from qa/regression/cases/garden/GARD-017.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-017) and re-stamp the hash below.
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

test("GARD-017: When saving a moved bed fails, the garden shows an error and returns the bed", async ({ page, request, shot }) => {
  const { user, read } = await setup(request, "reg-garden-move-fail", [rect("Alpha Bed", 0, 0)]);
  await loginUi(page, user);
  // Precondition: saving a bed fails with a server error.
  await page.route("**/api/Garden/*/beds/*", (route) =>
    route.request().method() === "PUT"
      ? route.fulfill({ status: 500, contentType: "application/json", body: "{}" })
      : route.continue(),
  );
  await page.getByText("Garden Assistant", { exact: true }).click();
  const bed = page.getByLabel("Alpha Bed");
  const panel = page.getByTestId("bed-details-panel");
  let startX = 0;

  await test.step("1. On Home, choose Garden Assistant and click Alpha Bed", async () => {
    await bed.locator("rect").click();

    await expect(bed).toHaveAttribute("data-selected", "true");
    startX = (await bed.locator("rect").boundingBox())!.x;
    await shot(page, "bed selected");
  });

  await test.step("2. Drag Alpha Bed 80 px to the right and release", async () => {
    const box = (await bed.locator("rect").boundingBox())!;
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 80, cy, { steps: 10 });
    await page.mouse.up();

    await expect(panel.getByTestId("bed-save-status")).toHaveText("Error");
    await expect(panel.getByText("Unable to save the bed. It was returned to its last saved position.")).toBeVisible();
    await expect.poll(async () => Math.abs((await bed.locator("rect").boundingBox())!.x - startX)).toBeLessThan(1);
    const [saved] = await read();
    expect(saved.positionX).toBe(0);
    expect(saved.positionY).toBe(0);
    await shot(page, "error shown and bed returned");
  });
});
