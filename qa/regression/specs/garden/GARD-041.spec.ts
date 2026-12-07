// case-sha256: a7be1e4b85264d794e7611d0a01f85529b0e4a2a48e4ece2e6f7c910490cd977
// Regression case GARD-041, compiled from qa/regression/cases/garden/GARD-041.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-041) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-041: Grid cells are 1 ft in Imperial and 1 m in Metric", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-gridunits");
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

  const units = page.getByRole("group", { name: "Units" });
  const lines = page.getByTestId(`bed-grid-${bedId}`).locator("line");
  // Vertical lines have x1 === x2, horizontal lines have y1 === y2.
  const counts = async () => {
    const all = await lines.evaluateAll((els) =>
      els.map((e) => ({ v: e.getAttribute("x1") === e.getAttribute("x2") })));
    return { vertical: all.filter((l) => l.v).length, horizontal: all.filter((l) => !l.v).length };
  };

  await test.step("1. On Home, choose Garden Assistant", async () => {
    await page.getByText("Garden Assistant", { exact: true }).click();

    await expect(lines).toHaveCount(13);
    expect(await counts()).toEqual({ vertical: 9, horizontal: 4 });
    await shot(page, "imperial grid, 1 ft cells");
  });

  await test.step("2. In the toolbar's Units group, press Metric", async () => {
    await units.getByRole("button", { name: "Metric" }).click();

    await expect(lines).toHaveCount(3);
    expect(await counts()).toEqual({ vertical: 2, horizontal: 1 });
    await shot(page, "metric grid, 1 m cells");
  });

  await test.step("3. Press Imperial", async () => {
    await units.getByRole("button", { name: "Imperial" }).click();

    await expect(lines).toHaveCount(13);
    expect(await counts()).toEqual({ vertical: 9, horizontal: 4 });
    await shot(page, "imperial grid again");
  });
});
