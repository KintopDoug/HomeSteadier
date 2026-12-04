// case-sha256: 599e717b62324ccf9616d8643c50572f7ccf7cb460721f520953bde7801c775a
// Regression case GARD-024, compiled from qa/regression/cases/garden/GARD-024.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-024) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-024: Clicking corners with the Polygon tool and clicking the first corner closes the shape and saves a polygon bed", async ({ page, request, shot }) => {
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

  await test.step("1. Choose Garden Assistant, press Polygon, click one point and move the pointer away", async () => {
    await at(150, 120);
    await page.mouse.move(box.x + 350, box.y + 120, { steps: 5 });
    await expect(page.getByTestId("polygon-edge-length")).toBeVisible();
    await expect(page.getByTestId("polygon-edge-length")).not.toHaveText("");
    await shot(page, "dashed edge with a length label");
  });

  await test.step("2. Click three more corners, then click the first corner again", async () => {
    await at(350, 120);
    await at(350, 280);
    await at(150, 280);
    await expect(panel).toBeHidden();
    await at(150, 120);
    await expect(panel).toBeVisible();
    await expect(panel.getByRole("heading", { name: "New bed" })).toBeVisible();
    await shot(page, "new bed panel after closing the shape");
  });

  await test.step("3. Name the bed and press Save", async () => {
    await panel.getByLabel(/^Name/).fill("Corner Bed");
    await panel.getByRole("button", { name: "Save" }).click();
    await expect(panel).toBeHidden();
    await expect(page.getByLabel("Corner Bed")).toBeVisible();
    const saved = await beds();
    expect(saved).toHaveLength(1);
    expect(saved[0].name).toBe("Corner Bed");
    expect(saved[0].shapeType).toBe("polygon");
    expect(saved[0].geometry.vertices).toHaveLength(4);
    await shot(page, "saved polygon bed on the canvas");
  });
});
