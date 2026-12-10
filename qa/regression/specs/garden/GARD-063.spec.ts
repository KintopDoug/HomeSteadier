// case-sha256: 07e0a82c4445c6a4017a652069c66e7a5a5867468d1921602f96fc11b4cf49d5
// Regression case GARD-063, compiled from qa/regression/cases/garden/GARD-063.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-063) and re-stamp the hash below.
import { test, expect, newUser, createFarm, loginUi } from "../../../fixtures";

test("GARD-063: A placed ruler shows end, move and rotation handles only while the Ruler tool is active", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-ruler");
  await createFarm(request, user);
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const canvasEl = page.getByTestId("garden-canvas");
  await expect(canvasEl).toBeVisible();
  const box = (await canvasEl.boundingBox())!;
  const tool = page.getByRole("group", { name: "Tool" });
  const labels = page.getByTestId(/^ruler-length-\d+$/);
  const hStart = page.getByRole("button", { name: "Move ruler start" });
  const hEnd = page.getByRole("button", { name: "Move ruler end" });
  const hMove = page.getByRole("button", { name: "Move ruler", exact: true });
  const hRot = page.getByRole("button", { name: "Rotate ruler" });
  const centre = async (l: typeof hStart) => {
    const b = (await l.locator("circle").last().boundingBox())!;
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const drawRuler = async () => {
    await tool.getByRole("button", { name: "Ruler" }).click();
    await page.mouse.move(box.x + 150, box.y + 150);
    await page.mouse.down();
    await page.mouse.move(box.x + 350, box.y + 150, { steps: 8 });
    await page.mouse.up();
    await expect(labels).toHaveCount(1);
  };
  const dragHandle = async (l: typeof hStart, dx: number, dy: number, release = true) => {
    const c = await centre(l);
    await page.mouse.move(c.x, c.y);
    await page.mouse.down();
    await page.mouse.move(c.x + dx, c.y + dy, { steps: 8 });
    if (release) await page.mouse.up();
  };
  const metres = async () => parseFloat((await labels.first().textContent())!);

  await test.step("1. Choose Garden Assistant, press Ruler and draw a ruler", async () => {
    await drawRuler();
    for (const h of [hStart, hEnd, hMove, hRot]) await expect(h).toBeVisible();
    await shot(page, "four handles on the ruler");
  });
  await test.step("2. Press Select", async () => {
    await tool.getByRole("button", { name: "Select" }).click();
    for (const h of [hStart, hEnd, hMove, hRot]) await expect(h).toHaveCount(0);
    await expect(labels).toHaveCount(1);
    await shot(page, "handles hidden under Select");
  });
});
