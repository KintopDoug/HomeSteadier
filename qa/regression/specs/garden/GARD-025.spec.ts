// case-sha256: eb81492dfe4c8ae1e4d6d5fd66b65acc8c00a53018a2f900109cc43c94b7c02e
// Regression case GARD-025, compiled from qa/regression/cases/garden/GARD-025.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-025) and re-stamp the hash below.
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-025: Clicking the first corner closes the polygon", async ({ page, request, shot }) => {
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
    await shot(page, "four corners, no panel yet");
  });

  await test.step("2. Click the first corner again", async () => {
    await click(160, 140);
    await expect(panel).toBeVisible();
    await saveAs("Closed Bed");
    const saved = await beds();
    expect(saved).toHaveLength(1);
    expect(saved[0].name).toBe("Closed Bed");
    expect(saved[0].shapeType).toBe("polygon");
    expect(saved[0].geometry.vertices).toHaveLength(4);
    await shot(page, "closed polygon bed saved");
  });
});
