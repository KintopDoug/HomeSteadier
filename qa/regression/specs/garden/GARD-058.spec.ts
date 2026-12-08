// case-sha256: 6f4ad0f21aa13b6403356f402f90770e4a147898da5c996f263f8917031a46c9
// Regression case GARD-058, compiled from qa/regression/cases/garden/GARD-058.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-058) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-058: A ruler can be removed on its own and Clear rulers removes all of them", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-ruler");
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const canvasEl = page.getByTestId("garden-canvas");
  await expect(canvasEl).toBeVisible();
  const box = (await canvasEl.boundingBox())!;
  const tool = page.getByRole("group", { name: "Tool" });
  const units = page.getByRole("group", { name: "Units" });
  const clear = page.getByRole("button", { name: "Clear rulers" });
  const labels = page.getByTestId(/^ruler-length-\d+$/);
  const drag = async (x: number, y: number, dx: number, dy: number, release = true) => {
    await page.mouse.move(box.x + x, box.y + y);
    await page.mouse.down();
    await page.mouse.move(box.x + x + dx, box.y + y + dy, { steps: 8 });
    if (release) await page.mouse.up();
  };
  const metres = async (i: number) => parseFloat((await labels.nth(i).textContent())!);
  const remove = page.getByRole("button", { name: "Remove ruler" });

  await test.step("1. Choose Garden Assistant, press Ruler and draw three rulers", async () => {
    await tool.getByRole("button", { name: "Ruler" }).click();
    await drag(120, 80, 200, 0);
    await drag(120, 160, 260, 0);
    await drag(120, 240, 320, 0);
    await expect(labels).toHaveCount(3);
    await shot(page, "three rulers");
  });
  const keep = [await labels.nth(0).textContent(), await labels.nth(2).textContent()];

  await test.step("2. Press Remove ruler on the second ruler", async () => {
    await remove.nth(1).click();
    await expect(labels).toHaveCount(2);
    await expect(labels.nth(0)).toHaveText(keep[0]!);
    await expect(labels.nth(1)).toHaveText(keep[1]!);
    await shot(page, "two rulers left");
  });

  await test.step("3. Press Clear rulers", async () => {
    await clear.click();
    await expect(labels).toHaveCount(0);
    await expect(clear).toBeDisabled();
    await shot(page, "no rulers");
  });
});
