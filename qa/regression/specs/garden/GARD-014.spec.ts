// case-sha256: d92601f5757da18333a2eb48d9326c046093d61a24cfcaa304841488d93406ed
// Regression case GARD-014, compiled from qa/regression/cases/garden/GARD-014.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-014) and re-stamp the hash below.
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

test("GARD-014: Arrow keys nudge the selected bed by one snap step", async ({ page, request, shot }) => {
  const { user, read } = await setup(request, "reg-garden-nudge", [rect("Alpha Bed", 0, 0)]);
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const bed = page.getByLabel("Alpha Bed");
  const status = page.getByTestId("bed-save-status");

  await test.step("1. On Home, choose Garden Assistant and click Alpha Bed", async () => {
    await bed.locator("rect").click();

    await expect(bed).toHaveAttribute("data-selected", "true");
    await shot(page, "bed selected");
  });

  await test.step("2. Press the Right arrow key, then the Down arrow key", async () => {
    await page.keyboard.press("ArrowRight");
    await expect(status).toHaveText("Saved");
    await page.keyboard.press("ArrowDown");
    await expect(status).toHaveText("Saved");

    await expect.poll(async () => {
      const [b] = await read();
      return [Number(b.positionX.toFixed(3)), Number(b.positionY.toFixed(3))];
    }).toEqual([0.152, 0.152]);
    await shot(page, "bed nudged right and down");
  });

  await test.step("3. Press Metric, click Alpha Bed again and press the Up arrow key", async () => {
    await page.getByRole("group", { name: "Units" }).getByRole("button", { name: "Metric" }).click();
    await expect(page.getByRole("group", { name: "Units" }).getByRole("button", { name: "Metric" })).toHaveAttribute("aria-pressed", "true");
    await bed.locator("rect").click();
    await page.keyboard.press("ArrowUp");

    await expect.poll(async () => {
      const [b] = await read();
      return Number(b.positionY.toFixed(4));
    }).toBe(0.1);
    await shot(page, "bed nudged up one metric step");
  });
});
