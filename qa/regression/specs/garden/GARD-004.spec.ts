// case-sha256: 30d9f9ade6f2e5cba350c84252d0877bcfabfe7bb780c7b169763860f8e00a65
// Regression case GARD-004, compiled from qa/regression/cases/garden/GARD-004.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-004) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-004: Holding Space and dragging pans the garden, a plain drag does not", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-pan");
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  const created = await api.send("POST", `/api/Garden/${garden.id}/beds`, {
    name: "Rect Bed", shapeType: "rectangle", geometry: { width: 3, length: 1.5 },
    sunlightHours: 6, positionX: 0, positionY: 0, rotationDeg: 0,
  });
  expect(created.status()).toBe(201);
  await loginUi(page, user);

  const bed = page.getByLabel("Rect Bed").locator("rect");
  const position = async () => {
    const b = (await bed.boundingBox())!;
    return { x: b.x, y: b.y };
  };

  await page.getByText("Garden Assistant", { exact: true }).click();
  await expect(bed).toBeVisible();
  const canvas = (await page.getByTestId("garden-canvas").boundingBox())!;
  const startX = canvas.x + canvas.width - 220;
  const startY = canvas.y + 30;

  await test.step("1. Drag on an empty part of the canvas with the left button only", async () => {
    const before = await position();
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 100, startY + 40, { steps: 8 });
    await page.mouse.up();

    const after = await position();
    expect(Math.abs(after.x - before.x)).toBeLessThan(2);
    expect(Math.abs(after.y - before.y)).toBeLessThan(2);
    await shot(page, "plain drag left the bed in place");
  });

  await test.step("2. Hold Space and drag about 100 px right and 40 px down", async () => {
    const before = await position();
    await page.mouse.move(startX, startY);
    await page.keyboard.down("Space");
    await page.mouse.down();
    await page.mouse.move(startX + 100, startY + 40, { steps: 8 });
    await page.mouse.up();
    await page.keyboard.up("Space");

    const after = await position();
    expect(after.x - before.x).toBeGreaterThan(80);
    expect(after.y - before.y).toBeGreaterThan(30);
    await shot(page, "bed moved with the Space-drag");
  });
});
