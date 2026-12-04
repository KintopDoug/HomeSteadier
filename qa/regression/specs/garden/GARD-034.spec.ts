// case-sha256: 60980da45cd1ccc7c6abf56565375fb2d414e4f00ff390faa3d312ef3a619891
// Regression case GARD-034, compiled from qa/regression/cases/garden/GARD-034.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-034) and re-stamp the hash below.
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test.use({ hasTouch: true });

test("GARD-034: A single finger dragging with the Rectangle tool draws a bed on a touch screen", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-touch-rect");
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const canvasEl = page.getByTestId("garden-canvas");
  await expect(canvasEl).toBeVisible();
  const box = (await canvasEl.boundingBox())!;
  const sx = box.x + 120, sy = box.y + 100;
  const panel = page.getByTestId("bed-draft-panel");
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", x?: number, y?: number) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: x!, y: y! }] });

  await test.step("1. Choose Garden Assistant, press Rectangle, put one finger on the canvas and drag without lifting", async () => {
    await page.getByRole("group", { name: "Tool" }).getByRole("button", { name: "Rectangle" }).click();
    await touch("touchStart", sx, sy);
    for (let i = 1; i <= 8; i++) await touch("touchMove", sx + 25 * i, sy + 15 * i);
    await expect(page.getByTestId("bed-draft-preview")).toBeVisible();
    await expect(page.getByTestId("bed-draft-size")).toHaveText(/^.+ × .+$/);
    await shot(page, "live preview while the finger is down");
  });

  await test.step("2. Lift the finger", async () => {
    await touch("touchEnd");
    await expect(panel).toBeVisible();
    await expect(panel.getByRole("heading", { name: "New bed" })).toBeVisible();
    await expect(panel.getByLabel("Width")).not.toHaveValue("");
    await expect(panel.getByLabel("Length")).not.toHaveValue("");
    await shot(page, "new bed panel after the drag");
  });

  await test.step("3. Type \"Touch Bed\" in Name and press Save", async () => {
    await panel.getByLabel(/^Name/).fill("Touch Bed");
    await panel.getByRole("button", { name: "Save" }).click();
    await expect(panel).toBeHidden();
    await expect.poll(async () => {
      const res = await api.get(`/api/Garden/${garden.id}/beds`);
      expect(res.status()).toBe(200);
      return ((await res.json()) as Array<{ name: string; shapeType: string }>).map((b) => `${b.name}:${b.shapeType}`);
    }).toEqual(["Touch Bed:rectangle"]);
    await shot(page, "saved bed");
  });
});
