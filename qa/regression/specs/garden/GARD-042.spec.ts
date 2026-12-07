// case-sha256: d5ea455e86c9ef6634a1b809a1101353577ea750d57967ecbd65b9711702e315
// Regression case GARD-042, compiled from qa/regression/cases/garden/GARD-042.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-042) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-042: The Snap grid toggle shows and hides a grid over the canvas, and it is on by default", async ({ page, request, shot }) => {

  const user = await newUser(request, "reg-garden-snapgrid");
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

  const grid = page.getByRole("button", { name: "Grid", exact: true });
  const snap = page.getByRole("button", { name: "Snap grid", exact: true });
  const snapGrid = page.getByTestId("snap-grid");
  const lines = page.getByTestId(`bed-grid-${bedId}`).locator("line");

  await test.step("1. On Home, choose Garden Assistant", async () => {
    await page.getByText("Garden Assistant", { exact: true }).click();

    await expect(snap).toHaveAttribute("aria-pressed", "true");
    await expect(snapGrid).toHaveCount(1);
    await shot(page, "snap grid on by default");
  });

  await test.step("2. Press Snap grid", async () => {
    await snap.click();

    await expect(snap).toHaveAttribute("aria-pressed", "false");
    await expect(snapGrid).toHaveCount(0);
    await shot(page, "snap grid off");
  });

  await test.step("3. Press Snap grid again", async () => {
    await snap.click();

    await expect(snap).toHaveAttribute("aria-pressed", "true");
    await expect(snapGrid).toHaveCount(1);
    await shot(page, "snap grid back on");
  });
});
