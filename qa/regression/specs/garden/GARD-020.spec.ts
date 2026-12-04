// case-sha256: 7e7e5fee7dd08a86d174637d0d616b314c54d9a68e675eb01afb4470886676ea
// Regression case GARD-020, compiled from qa/regression/cases/garden/GARD-020.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-020) and re-stamp the hash below.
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

const tool = (page: any, name: string) => page.getByRole("group", { name: "Tool" }).getByRole("button", { name });

test("GARD-020: Dragging a bed moves it while the Rectangle or Circle tool is active, without drawing", async ({ page, request, shot }) => {
  const { user, read } = await setup(request, "reg-garden-move-tool", [rect("Alpha Bed", 0, 0)]);
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const bed = page.getByLabel("Alpha Bed");
  const panel = page.getByTestId("bed-details-panel");
  const dragBed = async (dx: number, dy: number) => {
    const box = (await bed.locator("rect").boundingBox())!;
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + dx, cy + dy, { steps: 10 });
    await page.mouse.up();
  };
  let afterRectX = 0;

  await test.step("1. On Home, choose Garden Assistant and press Rectangle in the toolbar", async () => {
    await tool(page, "Rectangle").click();

    await expect(tool(page, "Rectangle")).toHaveAttribute("aria-pressed", "true");
    await shot(page, "rectangle tool pressed");
  });

  await test.step("2. Drag Alpha Bed from its centre 80 px to the right and 50 px down, then release", async () => {
    await dragBed(80, 50);

    await expect(panel.getByTestId("bed-save-status")).toHaveText("Saved");
    await expect(panel.getByRole("heading", { name: "New bed" })).toHaveCount(0);
    const beds = await read();
    expect(beds).toHaveLength(1);
    expect(beds[0].positionX).toBeGreaterThan(0);
    expect(beds[0].positionY).toBeGreaterThan(0);
    afterRectX = beds[0].positionX;
    await expect(tool(page, "Rectangle")).toHaveAttribute("aria-pressed", "true");
    await shot(page, "bed moved with the Rectangle tool");
  });

  await test.step("3. Press Circle in the toolbar and drag Alpha Bed another 60 px to the right, then release", async () => {
    await tool(page, "Circle").click();
    await dragBed(60, 0);

    await expect(panel.getByTestId("bed-save-status")).toHaveText("Saved");
    await expect(panel.getByRole("heading", { name: "New bed" })).toHaveCount(0);
    await expect.poll(async () => (await read())[0].positionX).toBeGreaterThan(afterRectX);
    expect(await read()).toHaveLength(1);
    await expect(tool(page, "Circle")).toHaveAttribute("aria-pressed", "true");
    await shot(page, "bed moved with the Circle tool");
  });
});
