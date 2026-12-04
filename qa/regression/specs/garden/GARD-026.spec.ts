// case-sha256: 3c41e49881fda080038402c8e000bcbe08de485cbf6f101b2bacdf702ba82bf3
// Regression case GARD-026, compiled from qa/regression/cases/garden/GARD-026.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-026) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-026: A polygon corner that would make the edges cross is refused", async ({ page, request, shot }) => {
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

  await test.step("1. Click top left, top right and bottom right corners", async () => {
    await at(150, 150);
    await at(350, 150);
    await at(350, 300);
    await expect(page.getByTestId("polygon-refusal")).toHaveCount(0);
    await shot(page, "three corners placed");
  });

  await test.step("2. Click a point above the top edge", async () => {
    await at(250, 80);
    await expect(page.getByTestId("polygon-refusal")).toHaveText("That corner would make the edges cross.");
    await shot(page, "crossing corner refused");
  });

  await test.step("3. Click the bottom left corner, press Enter, name the bed and Save", async () => {
    await at(150, 300);
    await page.keyboard.press("Enter");
    await expect(panel).toBeVisible();
    await panel.getByLabel(/^Name/).fill("No Cross");
    await panel.getByRole("button", { name: "Save" }).click();
    await expect(panel).toBeHidden();
    const saved = await beds();
    expect(saved).toHaveLength(1);
    expect(saved[0].name).toBe("No Cross");
    expect(saved[0].shapeType).toBe("polygon");
    expect(saved[0].geometry.vertices).toHaveLength(4);
    await shot(page, "saved bed without the refused corner");
  });
});
