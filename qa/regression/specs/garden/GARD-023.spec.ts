// case-sha256: 2f9af01ac3420cc412be1b9ee991d220838709a871825389dd94141dec7755f3
// Regression case GARD-023, compiled from qa/regression/cases/garden/GARD-023.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-023) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-023: An arrow key with Alt held does not nudge the selected bed", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-altarrow");
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  const created = await api.send("POST", `/api/Garden/${garden.id}/beds`, {
    name: "Alpha Bed", shapeType: "rectangle", geometry: { width: 3, length: 1.5 },
    sunlightHours: 6, positionX: 0, positionY: 0, rotationDeg: 0,
  });
  expect(created.status()).toBe(201);
  const read = async () => {
    const res = await api.get(`/api/Garden/${garden.id}/beds`);
    expect(res.status()).toBe(200);
    return (await res.json()) as Array<{ positionX: number; positionY: number }>;
  };
  await loginUi(page, user);
  await page.getByText("Garden Assistant", { exact: true }).click();
  const bed = page.getByLabel("Alpha Bed");
  const status = page.getByTestId("bed-save-status");

  await test.step("1. On Home, choose Garden Assistant and click Alpha Bed", async () => {
    await bed.locator("rect").click();

    await expect(bed).toHaveAttribute("data-selected", "true");
    await shot(page, "bed selected");
  });

  await test.step("2. Hold Alt and press the Right arrow key", async () => {
    await page.keyboard.press("Alt+ArrowRight");

    await expect(status).toHaveCount(0);
    const [b] = await read();
    expect([b.positionX, b.positionY]).toEqual([0, 0]);
    await shot(page, "bed did not move with Alt held");
  });

  await test.step("3. Press the Right arrow key on its own", async () => {
    await page.keyboard.press("ArrowRight");
    await expect(status).toHaveText("Saved");

    await expect.poll(async () => Number((await read())[0].positionX.toFixed(3))).toBe(0.152);
    await shot(page, "plain arrow nudged the bed");
  });
});
