// case-sha256: 054360137c287c36205c6d1dc600e00c3c7fb588318a5105f7df9b5d673d9d20
// Regression case GARD-019, compiled from qa/regression/cases/garden/GARD-019.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-019) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-019: A Circle drag that does not move draws nothing", async ({ page, request, shot }) => {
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

  await test.step("1. Press and release on the canvas without moving", async () => {
    await drag(0, 0);
    await expect(panel).toBeHidden();
    await shot(page, "no panel after a drag that did not move");
  });

  await test.step("2. Drag outward and release", async () => {
    await drag(120, 0);
    await expect(panel).toBeVisible();
    await shot(page, "normal circle drag opens the panel");
  });
});
