// case-sha256: ec4a100b13d37c8cd7087ddfdf86c601deb5da663daf0876fb6825fb0db205a4
// Regression case GARD-024, compiled from qa/regression/cases/garden/GARD-024.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-024) and re-stamp the hash below.
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-024: Clicking corners with the Polygon tool and pressing Enter saves a polygon bed", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-polygon");
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  type Bed = { name: string; shapeType: string; geometry: { vertices: Array<{ x: number; y: number }> } };
  const beds = async () => {
    const res = await api.get(`/api/Garden/${garden.id}/beds`);
    expect(res.status()).toBe(200);
    return (await res.json()) as Bed[];
  };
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
  const square = async () => {
    await click(160, 140);
    await click(300, 140);
    await click(300, 280);
    await click(160, 280);
  };
  const saveAs = async (name: string) => {
    await panel.getByLabel(/^Name/).fill(name);
    await panel.getByRole("button", { name: "Save" }).click();
    await expect(panel).toBeHidden();
  };

  await test.step("1. Choose Garden Assistant, press Polygon and click four corners", async () => {
    await square();
    const p = at(230, 330);
    await page.mouse.move(p.x, p.y);
    await expect(page.getByTestId("polygon-edge-length")).toHaveText(/\d/);
    await shot(page, "four corners with a live edge length");
  });

  await test.step("2. Press Enter", async () => {
    await page.keyboard.press("Enter");
    await expect(panel).toBeVisible();
    await expect(panel.getByRole("heading", { name: "New bed" })).toBeVisible();
    await expect(panel.getByLabel(/^Name/)).toBeVisible();
    await expect(panel.getByLabel("Sunlight hours")).toBeVisible();
    await expect(panel.getByLabel("Width")).toHaveCount(0);
    await expect(panel.getByLabel("Length")).toHaveCount(0);
    await expect(panel.getByLabel("Diameter")).toHaveCount(0);
    await shot(page, "new bed panel without size fields");
  });

  await test.step("3. Name the bed and press Save", async () => {
    await saveAs("Corner Bed");
    await expect(page.getByLabel("Corner Bed")).toBeVisible();
    const saved = await beds();
    expect(saved).toHaveLength(1);
    expect(saved[0].name).toBe("Corner Bed");
    expect(saved[0].shapeType).toBe("polygon");
    const v = saved[0].geometry.vertices;
    expect(v).toHaveLength(4);
    expect(Math.min(...v.map((p) => p.x))).toBeCloseTo(0, 6);
    expect(Math.min(...v.map((p) => p.y))).toBeCloseTo(0, 6);
    await shot(page, "saved polygon bed on the canvas");
  });

  await test.step("4. Click the bed", async () => {
    await page.getByLabel("Corner Bed").click();
    const details = page.getByTestId("bed-details-panel");
    await expect(details.getByText("Shape: Polygon")).toBeVisible();
    await expect(details.getByText(/Dimensions:/)).toHaveCount(0);
    await expect(details.getByText(/corners/)).toHaveCount(0);
    await shot(page, "polygon bed details");
  });
});
