// case-sha256: 0c522ad449d915ef9502dc2796993711cbe2305bcfc9f3fc7e4c12b3eba7fab9
// Regression case GARD-007, compiled from qa/regression/cases/garden/GARD-007.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-007) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-007: Dragging with the Rectangle tool and saving creates a bed", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-draw");
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  const beds = async () => {
    const res = await api.get(`/api/Garden/${garden.id}/beds`);
    expect(res.status()).toBe(200);
    return (await res.json()) as Array<{ name: string; shapeType: string; sunlightHours: number; geometry: { width: number; length: number } }>;
  };
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const canvasEl = page.getByTestId("garden-canvas");
  await expect(canvasEl).toBeVisible();
  const box = (await canvasEl.boundingBox())!;
  const sx = box.x + 120, sy = box.y + 100;
  const panel = page.getByTestId("bed-draft-panel");
  const drag = async (dx: number, dy: number, release = true) => {
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    await page.mouse.move(sx + dx, sy + dy, { steps: 8 });
    if (release) await page.mouse.up();
  };

  await test.step("1. Choose Garden Assistant, press Rectangle and drag without releasing", async () => {
    await page.getByRole("group", { name: "Tool" }).getByRole("button", { name: "Rectangle" }).click();
    await drag(200, 120, false);
    await expect(page.getByTestId("bed-draft-preview")).toBeVisible();
    await expect(page.getByTestId("bed-draft-size")).toHaveText(/^.+ × .+$/);
    await shot(page, "live preview and size label while dragging");
  });

  await test.step("2. Release the mouse", async () => {
    await page.mouse.up();
    await expect(panel).toBeVisible();
    await expect(panel.getByRole("heading", { name: "New bed" })).toBeVisible();
    await expect(panel.getByLabel(/^Name/)).toBeVisible();
    await expect(panel.getByLabel("Sunlight hours")).toBeVisible();
    await expect(panel.getByLabel("Width")).not.toHaveValue("");
    await expect(panel.getByLabel("Length")).not.toHaveValue("");
    await expect(panel.getByRole("button", { name: "Cancel" })).toBeVisible();
    await expect(panel.getByRole("button", { name: "Save" })).toBeVisible();
    await shot(page, "new bed panel");
  });

  await test.step("3. Name the bed, set Width to 7 ft and press Save", async () => {
    await panel.getByLabel(/^Name/).fill("Tomato Bed");
    await panel.getByLabel("Width").fill("7 ft");
    await panel.getByRole("button", { name: "Save" }).click();
    await expect(panel).toBeHidden();
    await expect(page.getByLabel("Tomato Bed")).toBeVisible();

    const saved = await beds();
    expect(saved).toHaveLength(1);
    expect(saved[0].name).toBe("Tomato Bed");
    expect(saved[0].shapeType).toBe("rectangle");
    expect(saved[0].sunlightHours).toBe(6);
    expect(saved[0].geometry.width).toBeCloseTo(2.1336, 3);
    await shot(page, "saved bed on the canvas");
  });
});
