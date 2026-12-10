// case-sha256: d8a351927584aaaa5992eb52daf9a4cb4ea380892a6b2f328dcdb8422126aef9
// Regression case GARD-066, compiled from qa/regression/cases/garden/GARD-066.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-066) and re-stamp the hash below.
import { test, expect, newUser, createFarm, loginUi } from "../../../fixtures";

test("GARD-066: Dragging a ruler's rotation handle turns the ruler about its centre, and Shift locks it vertical", async ({ page, request, shot }) => {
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

  let before = 0;
  let m0 = { x: 0, y: 0 };
  await test.step("1. Draw a horizontal ruler and note its length and centre", async () => {
    await drawRuler();
    before = await metres();
    m0 = await centre(hMove);
    await shot(page, "ruler drawn");
  });
  await test.step("2. Drag the Rotate ruler handle to the right, slightly off vertical, and release", async () => {
    const r = await centre(hRot);
    await page.mouse.move(r.x, r.y);
    await page.mouse.down();
    await page.mouse.move(m0.x + 60, m0.y + 80, { steps: 8 });
    await page.mouse.up();
    const s = await centre(hStart);
    const e = await centre(hEnd);
    expect(Math.abs(s.y - e.y)).toBeGreaterThan(5);
    const m1 = await centre(hMove);
    expect(Math.abs(m1.x - m0.x)).toBeLessThan(1);
    expect(Math.abs(m1.y - m0.y)).toBeLessThan(1);
    expect(await metres()).toBeCloseTo(before, 2);
    await shot(page, "rotated about the centre");
  });
  await test.step("3. Hold Shift and drag the Rotate ruler handle slightly off vertical, then release", async () => {
    const r = await centre(hRot);
    await page.keyboard.down("Shift");
    await page.mouse.move(r.x, r.y);
    await page.mouse.down();
    await page.mouse.move(m0.x + 100, m0.y + 6, { steps: 8 });
    await page.mouse.up();
    await page.keyboard.up("Shift");
    const s = await centre(hStart);
    const e = await centre(hEnd);
    expect(Math.abs(s.x - e.x)).toBeLessThan(1);
    expect(await metres()).toBeCloseTo(before, 2);
    await shot(page, "locked exactly vertical");
  });
});
