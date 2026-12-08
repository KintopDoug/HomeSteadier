// case-sha256: 724a56fe0df9e5690f1769dbd583360f7733164c8109eafe8bb111d5f8dcf4eb
// Regression case GARD-062, compiled from qa/regression/cases/garden/GARD-062.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-062) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-062: A selected polygon bed labels every edge and lists its side lengths, and unselected polygons show no edge labels", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-polyedges");
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  const make = async (name: string, x: number, vertices: Array<{ x: number; y: number }>) => {
    const res = await api.send("POST", `/api/Garden/${garden.id}/beds`, {
      name, shapeType: "polygon", geometry: { vertices }, sunlightHours: 6, positionX: x, positionY: 0, rotationDeg: 0,
    });
    expect(res.status()).toBe(201);
    return (await res.json()).id as number;
  };
  const idA = await make("Poly A", -5, [{ x: -2, y: -1 }, { x: 2, y: -1 }, { x: 2, y: 1 }, { x: -2, y: 1 }]);
  const idB = await make("Poly B", 3, [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 4 }]);
  await loginUi(page, user);

  const labelsOf = (id: number) => page.getByTestId(new RegExp(`^bed-dimension-${id}-`));
  const panel = page.getByTestId("bed-details-panel");

  await test.step("1. On Home, choose Garden Assistant, and in the toolbar's Units group press Metric", async () => {
    await page.getByText("Garden Assistant", { exact: true }).click();
    await page.getByRole("group", { name: "Units" }).getByRole("button", { name: "Metric" }).click();
    await expect(page.getByLabel("Poly A").first()).toBeVisible();
    await expect(labelsOf(idA)).toHaveCount(0);
    await expect(labelsOf(idB)).toHaveCount(0);
    await shot(page, "no edge labels with nothing selected");
  });

  await test.step("2. Click Poly B", async () => {
    await page.getByLabel("Poly B").first().click();
    await expect(labelsOf(idB)).toHaveCount(3);
    expect((await labelsOf(idB).allTextContents()).sort()).toEqual(["3.00 m", "4.00 m", "5.00 m"]);
    await expect(labelsOf(idA)).toHaveCount(0);
    await expect(panel.getByText("Shape: Polygon")).toBeVisible();
    await expect(panel.getByTestId("bed-polygon-side-0")).toHaveText("Side 1: 3.00 m");
    await expect(panel.getByTestId("bed-polygon-side-1")).toHaveText("Side 2: 4.00 m");
    await expect(panel.getByTestId("bed-polygon-side-2")).toHaveText("Side 3: 5.00 m");
    await expect(panel.getByText(/Dimensions:/)).toHaveCount(0);
    await expect(panel.getByText(/corners/)).toHaveCount(0);
    await shot(page, "triangle labelled and listed");
  });

  await test.step("3. Click Poly A", async () => {
    await page.getByLabel("Poly A").first().click();
    await expect(labelsOf(idA)).toHaveCount(4);
    expect((await labelsOf(idA).allTextContents()).sort()).toEqual(["2.00 m", "2.00 m", "4.00 m", "4.00 m"]);
    await expect(labelsOf(idB)).toHaveCount(0);
    await expect(panel.getByTestId(/^bed-polygon-side-/)).toHaveCount(4);
    await expect(panel.getByTestId("bed-polygon-side-0")).toHaveText("Side 1: 4.00 m");
    await expect(panel.getByTestId("bed-polygon-side-1")).toHaveText("Side 2: 2.00 m");
    await shot(page, "rectangle-shaped polygon labelled and listed");
  });
});
