// case-sha256: e5eaf7e00f4ed022995d2b070ca1572bd1b29e1519b88cb3ee766efe408470d2
// Regression case GARD-051, compiled from qa/regression/cases/garden/GARD-051.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-051) and re-stamp the hash below.
// case-sha256: <filled in by stamp>
import { test, expect, newUser, createFarm, loginUi } from "../../../fixtures";

test("GARD-051: A polygon bed's name is drawn inside the shape, not at the corner or in a notch", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-polylabel");
  await createFarm(request, user);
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

  await test.step("1. Choose Garden Assistant, press Polygon, click the six corners of an L and press Enter", async () => {
    await click(160, 140);
    await click(220, 140);
    await click(220, 240);
    await click(360, 240);
    await click(360, 300);
    await click(160, 300);
    await page.keyboard.press("Enter");
    await expect(panel).toBeVisible();
    await expect(panel.getByRole("heading", { name: "New bed" })).toBeVisible();
    await shot(page, "new bed panel for the L shape");
  });

  await test.step("2. Name the bed Lbed and press Save", async () => {
    await panel.getByLabel(/^Name/).fill("Lbed");
    await panel.getByRole("button", { name: "Save" }).click();
    await expect(panel).toBeHidden();
    const label = page.getByRole("img", { name: "Garden beds" }).getByText("Lbed", { exact: true });
    await expect(label).toBeVisible();
    const lb = (await label.boundingBox())!;
    const cx = lb.x + lb.width / 2 - box.x;
    const cy = lb.y + lb.height / 2 - box.y;
    const inUpright = cx >= 160 && cx <= 220 && cy >= 140 && cy <= 300;
    const inBottom = cx >= 160 && cx <= 360 && cy >= 240 && cy <= 300;
    expect(inUpright || inBottom).toBe(true);
    const inNotch = cx > 220 && cy < 240;
    expect(inNotch).toBe(false);
    expect(Math.hypot(cx - 160, cy - 140)).toBeGreaterThan(20);
    await shot(page, "name inside the L-shaped bed");
  });
});
