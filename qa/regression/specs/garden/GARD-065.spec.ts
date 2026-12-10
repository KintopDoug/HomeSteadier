// case-sha256: ad7809232da288a6aaaeef81b9f8da01a3c4fa84522f9455ad984848652e9417
// Regression case GARD-065, compiled from qa/regression/cases/garden/GARD-065.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-065) and re-stamp the hash below.
import { test, expect, newUser, createFarm, loginUi } from "../../../fixtures";

test("GARD-065: Dragging a ruler's centre handle moves the whole ruler without changing its length", async ({ page, request, shot }) => {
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
  let s0 = { x: 0, y: 0 };
  let e0 = { x: 0, y: 0 };
  await test.step("1. Draw a ruler and note its length", async () => {
    await drawRuler();
    before = await metres();
    s0 = await centre(hStart);
    e0 = await centre(hEnd);
    await shot(page, "ruler drawn");
  });
  await test.step("2. Drag the Move ruler handle down and to the right, then release", async () => {
    await dragHandle(hMove, 60, 80);
    const s1 = await centre(hStart);
    const e1 = await centre(hEnd);
    expect(s1.y - s0.y).toBeGreaterThan(60);
    expect(e1.y - e0.y).toBeGreaterThan(60);
    expect(Math.abs(s1.y - s0.y - (e1.y - e0.y))).toBeLessThan(2);
    expect(Math.abs(s1.x - s0.x - (e1.x - e0.x))).toBeLessThan(2);
    await expect(labels).toHaveCount(1);
    expect(await metres()).toBeCloseTo(before, 2);
    await shot(page, "ruler moved, same length");
  });
});
