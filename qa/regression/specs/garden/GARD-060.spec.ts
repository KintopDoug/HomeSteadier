// case-sha256: 773d3d5450ad03186cb38828719db61c5fca9f3f67f8ab3a40fe90bc8e1c0f9c
// Regression case GARD-060, compiled from qa/regression/cases/garden/GARD-060.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-060) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-060: Drawing a ruler across a bed does not select or move the bed", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-ruler");
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  const created = await api.send("POST", `/api/Garden/${garden.id}/beds`, {
    name: "Alpha Bed", shapeType: "rectangle", geometry: { width: 3, length: 1.5 },
    sunlightHours: 6, positionX: 0, positionY: 0, rotationDeg: 0,
  });
  expect(created.status()).toBe(201);
  const bedId = (await created.json()).id;
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const bed = page.getByLabel("Alpha Bed");
  await expect(bed).toBeVisible();
  const tool = page.getByRole("group", { name: "Tool" });
  const labels = page.getByTestId(/^ruler-length-\d+$/);
  const bb = (await bed.boundingBox())!;
  const cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2;

  await test.step("1. Choose Garden Assistant, press Ruler, then press in the middle of Alpha Bed and drag across it", async () => {
    await tool.getByRole("button", { name: "Ruler" }).click();
    await page.mouse.move(cx - 20, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 20, cy + 2, { steps: 8 });
    await page.mouse.up();
    await expect(labels).toHaveCount(1);
    await expect(page.getByTestId("bed-details-panel")).toBeHidden();
    const beds = await (await api.get(`/api/Garden/${garden.id}/beds`)).json();
    expect(beds).toHaveLength(1);
    expect(beds[0].id).toBe(bedId);
    expect(beds[0].positionX).toBe(0);
    expect(beds[0].positionY).toBe(0);
    await shot(page, "ruler over an unselected bed");
  });

  await test.step("2. Press Select and click Alpha Bed beside the ruler line", async () => {
    await tool.getByRole("button", { name: "Select" }).click();
    await page.mouse.click(cx, bb.y + 8);
    await expect(page.getByTestId("bed-details-panel")).toBeVisible();
    await expect(labels).toHaveCount(1);
    await shot(page, "bed selected, ruler still drawn");
  });
});
