// case-sha256: 2ad032a8e99e21f45f78cf8d8389776fc028c534b6d87d4cc5b0fc4d2f30bce2
// case-sha256: x
// Regression case GARD-046, compiled from qa/regression/cases/garden/GARD-046.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-046) and re-stamp the hash below.
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

const setup = async (request: any, label: string, withBed: boolean) => {
  const user = await newUser(request, label);
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  if (withBed) {
    const res = await api.send("POST", `/api/Garden/${garden.id}/beds`, rect);
    expect(res.status()).toBe(201);
  }
  const read = async (): Promise<any[]> => {
    const r = await api.get(`/api/Garden/${garden.id}/beds`);
    expect(r.status()).toBe(200);
    return await r.json();
  };
  return { user, api, garden, read };
};
const rect = { name: "Alpha Bed", shapeType: "rectangle", geometry: { width: 3, length: 1.5 }, sunlightHours: 6, positionX: 0, positionY: 0, rotationDeg: 0 };

test("GARD-046: Undo removes a newly drawn bed and Redo brings it back", async ({ page, request, shot }) => {
  const { user, read } = await setup(request, "reg-undo-create", false);
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const canvasEl = page.getByTestId("garden-canvas");
  await expect(canvasEl).toBeVisible();
  const box = (await canvasEl.boundingBox())!;
  const panel = page.getByTestId("bed-draft-panel");
  const names = async () => (await read()).map((b) => b.name);

  await test.step("1. Pick Rectangle, drag, name the bed Tomato Bed and press Save", async () => {
    await page.getByRole("group", { name: "Tool" }).getByRole("button", { name: "Rectangle" }).click();
    await page.mouse.move(box.x + 120, box.y + 100);
    await page.mouse.down();
    await page.mouse.move(box.x + 320, box.y + 220, { steps: 8 });
    await page.mouse.up();
    await panel.getByLabel(/^Name/).fill("Tomato Bed");
    await panel.getByRole("button", { name: "Save" }).click();
    await expect(page.getByLabel("Tomato Bed")).toBeVisible();
    await expect.poll(names).toEqual(["Tomato Bed"]);
    await shot(page, "bed created");
  });

  await test.step("2. Press Undo", async () => {
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByLabel("Tomato Bed")).toHaveCount(0);
    await expect.poll(names).toEqual([]);
    await shot(page, "bed removed");
  });

  await test.step("3. Press Redo", async () => {
    await page.getByRole("button", { name: "Redo" }).click();
    await expect(page.getByLabel("Tomato Bed")).toBeVisible();
    await expect.poll(names).toEqual(["Tomato Bed"]);
    await shot(page, "bed back");
  });
});
