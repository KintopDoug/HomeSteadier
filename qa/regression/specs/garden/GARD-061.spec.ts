// case-sha256: 69b6d82b66961ca8a19b4cd94cd2f6a99a2f3c7efe804fd2a103b886dcdeb670
// Regression case GARD-061, compiled from qa/regression/cases/garden/GARD-061.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-061) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-061: Rulers are temporary: they are not saved and are gone after a reload", async ({ page, request, shot }) => {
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
  const writes: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/") && r.method() !== "GET") writes.push(`${r.method()} ${r.url()}`);
  });

  await test.step("1. Choose Garden Assistant, press Ruler and draw a ruler", async () => {
    await tool.getByRole("button", { name: "Ruler" }).click();
    await drag(120, 100, 250, 0);
    await expect(labels).toHaveCount(1);
    expect(writes).toEqual([]);
    await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Redo" })).toBeDisabled();
    await shot(page, "ruler drawn, nothing saved");
  });

  await test.step("2. Reload the page", async () => {
    await page.reload();
    await expect(page.getByTestId("garden-canvas")).toBeVisible();
    await expect(labels).toHaveCount(0);
    await expect(clear).toBeDisabled();
    await shot(page, "rulers gone after reload");
  });
});
