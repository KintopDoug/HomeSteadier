// case-sha256: 83b698f0f688141c11fc827bdb2008df37686c55b291da1e1cfd8428b3cfd690
// Regression case GARD-016, compiled from qa/regression/cases/garden/GARD-016.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-016) and re-stamp the hash below.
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

test("GARD-016: Overlapping beds are highlighted and warned about, and moving into an overlap is allowed", async ({ page, request, shot }) => {
  const { user, read } = await setup(request, "reg-garden-overlap", [
    rect("Alpha Bed", 0, 0),
    rect("Bravo Bed", 1, 0.5),
    rect("Charlie Bed", 0, 3),
  ]);
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const alpha = page.getByLabel("Alpha Bed");
  const bravo = page.getByLabel("Bravo Bed");
  const charlie = page.getByLabel("Charlie Bed");
  const warning = page.getByTestId("bed-overlap-warning");
  const fill = (bed: ReturnType<typeof page.getByLabel>) => bed.locator("rect").getAttribute("fill");
  let startY = 0;

  await test.step("1. On Home, choose Garden Assistant and click Alpha Bed", async () => {
    await alpha.locator("rect").click({ position: { x: 5, y: 5 } });

    await expect(warning).toHaveText("Overlaps Bravo Bed.");
    expect(await fill(alpha)).toBe("#c62828");
    expect(await fill(bravo)).toBe("#c62828");
    expect(await fill(charlie)).not.toBe("#c62828");
    await shot(page, "overlapping beds in red");
  });

  await test.step("2. Click Charlie Bed", async () => {
    await charlie.locator("rect").click();

    await expect(charlie).toHaveAttribute("data-selected", "true");
    await expect(warning).toHaveCount(0);
    startY = (await read()).find((b) => b.name === "Charlie Bed")!.positionY;
    await shot(page, "no warning for Charlie Bed");
  });

  await test.step("3. With Charlie Bed selected, press the Up arrow key 12 times (it passes through Alpha Bed)", async () => {
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("ArrowUp");
      await expect(page.getByTestId("bed-save-status")).toHaveText("Saved");
    }

    await expect(warning).toContainText("Alpha Bed");
    expect(await fill(charlie)).toBe("#c62828");
    const saved = (await read()).find((b) => b.name === "Charlie Bed")!;
    expect(saved.positionY).toBeLessThan(startY);
    await shot(page, "moved into an overlap, allowed and flagged");
  });
});
