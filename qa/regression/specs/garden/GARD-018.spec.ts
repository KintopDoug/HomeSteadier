// case-sha256: 5500eecfb546821d691f4dddb7b6a0153354c2cf48711c0221cd6adadfbcee1e
// Regression case GARD-018, compiled from qa/regression/cases/garden/GARD-018.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-018) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-018: Dragging with the Circle tool from the centre outward and saving creates a circular bed", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-circle");
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const canvasEl = page.getByTestId("garden-canvas");
  await expect(canvasEl).toBeVisible();
  const box = (await canvasEl.boundingBox())!;
  const sx = box.x + 160, sy = box.y + 140;
  const panel = page.getByTestId("bed-draft-panel");
  const drag = async (dx: number, dy: number, release = true) => {
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    if (dx !== 0 || dy !== 0) await page.mouse.move(sx + dx, sy + dy, { steps: 8 });
    if (release) await page.mouse.up();
  };
  await page.getByRole("group", { name: "Tool" }).getByRole("button", { name: "Circle" }).click();

  await test.step("1. Choose Garden Assistant, press Circle and drag outward without releasing", async () => {
    await drag(120, 0, false);
    await expect(page.getByTestId("bed-draft-preview")).toBeVisible();
    await expect(page.getByTestId("bed-draft-size")).toHaveText(/^Ø /);
    await shot(page, "live preview circle with a diameter label");
  });

  await test.step("2. Release the mouse", async () => {
    await page.mouse.up();
    await expect(panel).toBeVisible();
    await expect(panel.getByRole("heading", { name: "New bed" })).toBeVisible();
    await expect(panel.getByLabel(/^Name/)).toBeVisible();
    await expect(panel.getByLabel("Sunlight hours")).toBeVisible();
    await expect(panel.getByLabel("Diameter")).not.toHaveValue("");
    await expect(panel.getByLabel("Width")).toHaveCount(0);
    await expect(panel.getByLabel("Length")).toHaveCount(0);
    await shot(page, "new bed panel with a Diameter field");
  });

  await test.step("3. Name the bed, set Diameter to 4 ft and press Save", async () => {
    await panel.getByLabel(/^Name/).fill("Round Herbs");
    await panel.getByLabel("Diameter").fill("4 ft");
    await panel.getByRole("button", { name: "Save" }).click();
    await expect(panel).toBeHidden();
    await expect(page.getByLabel("Round Herbs")).toBeVisible();

    const res = await api.get(`/api/Garden/${garden.id}/beds`);
    expect(res.status()).toBe(200);
    const saved = (await res.json()) as Array<{ name: string; shapeType: string; geometry: { radius: number } }>;
    expect(saved).toHaveLength(1);
    expect(saved[0].name).toBe("Round Herbs");
    expect(saved[0].shapeType).toBe("circle");
    expect(saved[0].geometry.radius).toBeCloseTo(0.6096, 3);
    await shot(page, "saved circular bed on the canvas");
  });
});
