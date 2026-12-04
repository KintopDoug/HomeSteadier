// case-sha256: 8457bc4823e37c9575ade3e85a12de5e42a2964fd7518484b622735ecd8cd68e
// Regression case GARD-027, compiled from qa/regression/cases/garden/GARD-027.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-027) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-027: Backspace removes the last polygon corner", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-poly");
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const canvasEl = page.getByTestId("garden-canvas");
  await expect(canvasEl).toBeVisible();
  const box = (await canvasEl.boundingBox())!;
  const at = (x: number, y: number) => page.mouse.click(box.x + x, box.y + y);
  const panel = page.getByTestId("bed-draft-panel");
  await page.getByRole("group", { name: "Tool" }).getByRole("button", { name: "Polygon" }).click();
  const beds = async () => {
    const res = await api.get(`/api/Garden/${garden.id}/beds`);
    expect(res.status()).toBe(200);
    return (await res.json()) as Array<{ name: string; shapeType: string; geometry: { vertices: unknown[] } }>;
  };

  await test.step("1. Click four corners of a square", async () => {
    await at(150, 120);
    await at(350, 120);
    await at(350, 280);
    await at(150, 280);
    await expect(panel).toBeHidden();
    await shot(page, "four corners placed");
  });

  await test.step("2. Press Backspace, then Enter", async () => {
    await page.keyboard.press("Backspace");
    await page.keyboard.press("Enter");
    await expect(panel).toBeVisible();
    await expect(panel.getByRole("heading", { name: "New bed" })).toBeVisible();
    await shot(page, "new bed panel after removing a corner");
  });

  await test.step("3. Name the bed Triangle and press Save", async () => {
    await panel.getByLabel(/^Name/).fill("Triangle");
    await panel.getByRole("button", { name: "Save" }).click();
    await expect(panel).toBeHidden();
    const saved = await beds();
    expect(saved).toHaveLength(1);
    expect(saved[0].name).toBe("Triangle");
    expect(saved[0].shapeType).toBe("polygon");
    expect(saved[0].geometry.vertices).toHaveLength(3);
    await shot(page, "saved triangle");
  });
});
