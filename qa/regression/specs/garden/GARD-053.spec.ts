// case-sha256: 0a9e0667012a33b1ace16daa5cfe21c5c71481c1720f6dd96a6d8d2bda3987b8
// case-sha256: x
// Regression case GARD-053, compiled from qa/regression/cases/garden/GARD-053.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-053) and re-stamp the hash below.
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-053: The Labels setting survives a reload", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-labelspersist");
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

  await test.step("1. On Home, choose Garden Assistant, then press Labels to turn it off", async () => {
    await page.getByText("Garden Assistant", { exact: true }).click();
    await expect(labels).toHaveAttribute("aria-pressed", "true");
    await labels.click();

    await expect(labels).toHaveAttribute("aria-pressed", "false");
    await expect(width).toHaveCount(0);
    await shot(page, "labels off");
  });

  await test.step("2. Reload the page", async () => {
    await page.reload();

    await expect(labels).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByTestId(`garden-bed-${bedId}`)).toBeVisible();
    await expect(width).toHaveCount(0);
    await shot(page, "labels still off after reload");
  });

  await test.step("3. Press Labels to turn it on, then reload the page", async () => {
    await labels.click();
    await expect(labels).toHaveAttribute("aria-pressed", "true");
    await page.reload();

    await expect(labels).toHaveAttribute("aria-pressed", "true");
    await expect(width).toBeVisible();
    await shot(page, "labels still on after reload");
  });
});
