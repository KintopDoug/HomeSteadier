// case-sha256: 6bb93688df4e948b4341d6b8cb94b9f0e2d6caaafbbf450cb79540ae26a06d04
// Regression case GARD-056, compiled from qa/regression/cases/garden/GARD-056.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-056) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-056: Dragging with the Ruler tool draws a ruler with a live preview and length label, and the tool stays active", async ({ page, request, shot }) => {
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

  await test.step("1. Choose Garden Assistant, press Metric and press Ruler", async () => {
    await units.getByRole("button", { name: "Metric" }).click();
    await tool.getByRole("button", { name: "Ruler" }).click();
    await expect(tool.getByRole("button", { name: "Ruler" })).toHaveAttribute("aria-pressed", "true");
    await expect(clear).toBeDisabled();
    await shot(page, "ruler tool active");
  });

  await test.step("2. Press and drag without releasing", async () => {
    await drag(120, 100, 200, 0, false);
    await expect(page.getByTestId("ruler-preview")).toBeVisible();
    await expect(page.getByTestId("ruler-preview-length")).toHaveText(/^\d+\.\d+ m$/);
    await shot(page, "live ruler preview");
  });

  await test.step("3. Release the mouse", async () => {
    await page.mouse.up();
    await expect(page.getByTestId("ruler-preview")).toBeHidden();
    await expect(labels).toHaveCount(1);
    await expect(labels.first()).toHaveText(/^\d+\.\d+ m$/);
    await expect(tool.getByRole("button", { name: "Ruler" })).toHaveAttribute("aria-pressed", "true");
    await expect(clear).toBeEnabled();
    await shot(page, "finished ruler");
  });

  await test.step("4. Draw a second ruler twice as long", async () => {
    await drag(120, 200, 400, 0);
    await expect(labels).toHaveCount(2);
    const first = await metres(0);
    const second = await metres(1);
    expect(second / first).toBeCloseTo(2, 1);
    await shot(page, "second ruler twice as long");
  });
});
