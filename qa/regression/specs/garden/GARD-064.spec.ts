// case-sha256: 8e567a0fbdcf0c819e828784f0d631078ce966ae0684e50a2f0fb2f58a224ed4
// Regression case GARD-064, compiled from qa/regression/cases/garden/GARD-064.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-064) and re-stamp the hash below.
import { test, expect, newUser, createFarm, loginUi } from "../../../fixtures";

test("GARD-064: Dragging a ruler's end handle moves only that end and the length label updates", async ({ page, request, shot }) => {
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
  let startAt = { x: 0, y: 0 };
  await test.step("1. Draw a horizontal ruler and note its length", async () => {
    await drawRuler();
    before = await metres();
    startAt = await centre(hStart);
    expect(before).toBeGreaterThan(0);
    await shot(page, "ruler drawn");
  });
  await test.step("2. Press on the end handle and drag it right without releasing", async () => {
    await dragHandle(hEnd, 120, 0, false);
    expect(await metres()).toBeGreaterThan(before);
    const s = await centre(hStart);
    expect(Math.abs(s.x - startAt.x)).toBeLessThan(1);
    expect(Math.abs(s.y - startAt.y)).toBeLessThan(1);
    await shot(page, "length grows while dragging");
  });
  await test.step("3. Release the mouse", async () => {
    await page.mouse.up();
    await expect(labels).toHaveCount(1);
    expect(await metres()).toBeGreaterThan(before);
    const s = await centre(hStart);
    expect(Math.abs(s.x - startAt.x)).toBeLessThan(1);
    expect(Math.abs(s.y - startAt.y)).toBeLessThan(1);
    await shot(page, "only the end moved");
  });
});
