// case-sha256: d9e14085c1f33740fd2a4ca1dc48fbb5f18474c06660f700e3dbff413a219a08
// Regression case GARD-026, compiled from qa/regression/cases/garden/GARD-026.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-026) and re-stamp the hash below.
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-026: Backspace removes the last polygon corner", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-polygon");
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  type Bed = { name: string; shapeType: string; geometry: { vertices: Array<{ x: number; y: number }> } };
  const beds = async () => {
    const res = await api.get(`/api/Garden/${garden.id}/beds`);
    expect(res.status()).toBe(200);
    return (await res.json()) as Bed[];
  };
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const canvasEl = page.getByTestId("garden-canvas");
  await expect(canvasEl).toBeVisible();
  const box = (await canvasEl.boundingBox())!;
  const at = (x: number, y: number) => ({ x: box.x + x, y: box.y + y });
  const click = async (x: number, y: number) => {
    const p = at(x, y);
    await page.mouse.move(p.x, p.y);
    await page.mouse.click(p.x, p.y);
  };
  const panel = page.getByTestId("bed-draft-panel");
  await page.getByRole("group", { name: "Tool" }).getByRole("button", { name: "Polygon" }).click();
  const square = async () => {
    await click(160, 140);
    await click(300, 140);
    await click(300, 280);
    await click(160, 280);
  };
  const saveAs = async (name: string) => {
    await panel.getByLabel(/^Name/).fill(name);
    await panel.getByRole("button", { name: "Save" }).click();
    await expect(panel).toBeHidden();
  };

  await test.step("1. Choose Garden Assistant, press Polygon and click four corners", async () => {
    await square();
    await expect(panel).toBeHidden();
    await shot(page, "four corners placed");
  });

  await test.step("2. Press Backspace, then press Enter", async () => {
    await page.keyboard.press("Backspace");
    await page.keyboard.press("Enter");
    await expect(panel).toBeVisible();
    await saveAs("Triangle Bed");
    const saved = await beds();
    expect(saved).toHaveLength(1);
    expect(saved[0].name).toBe("Triangle Bed");
    expect(saved[0].shapeType).toBe("polygon");
    expect(saved[0].geometry.vertices).toHaveLength(3);
    await shot(page, "triangle bed saved");
  });
});
