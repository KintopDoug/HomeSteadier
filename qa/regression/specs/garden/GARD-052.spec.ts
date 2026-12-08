// case-sha256: 28869169505741e3fda92a9a24ea724cb2dc636d8eb4882d5b08f46fb5b013f3
// case-sha256: x
// Regression case GARD-052, compiled from qa/regression/cases/garden/GARD-052.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-052) and re-stamp the hash below.
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-052: The Labels toggle shows and hides bed dimension labels, and it is on by default", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-labels");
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

  const labels = page.getByRole("button", { name: "Labels", exact: true });
  const width = page.getByTestId(`bed-dimension-${bedId}-width`);

  await test.step("1. On Home, choose Garden Assistant", async () => {
    await page.getByText("Garden Assistant", { exact: true }).click();

    await expect(labels).toHaveAttribute("aria-pressed", "true");
    await expect(width).toBeVisible();
    await shot(page, "labels shown by default");
  });

  await test.step("2. Press Labels", async () => {
    await labels.click();

    await expect(labels).toHaveAttribute("aria-pressed", "false");
    await expect(width).toHaveCount(0);
    await expect(page.getByTestId(`garden-bed-${bedId}`)).toBeVisible();
    await expect(page.getByLabel("Alpha Bed")).toBeVisible();
    await shot(page, "labels hidden, bed still drawn");
  });

  await test.step("3. Click Alpha Bed", async () => {
    await page.getByTestId(`garden-bed-${bedId}`).click();

    await expect(page.getByTestId("bed-details-panel").getByText(`Dimensions: 9' 10" × 4' 11"`)).toBeVisible();
    await expect(width).toHaveCount(0);
    await shot(page, "details panel keeps dimensions");
  });

  await test.step("4. Press Labels again", async () => {
    await labels.click();

    await expect(labels).toHaveAttribute("aria-pressed", "true");
    await expect(width).toBeVisible();
    await shot(page, "labels shown again");
  });
});
