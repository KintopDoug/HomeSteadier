// case-sha256: b5e138951f056407a885ccbdd721ae35cbcc9ffcf0971727a354a9910d86e797
// Regression case GARD-002, compiled from qa/regression/cases/garden/GARD-002.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-002) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-002: The garden draws each bed and clicking a bed selects it", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-beds");
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  const rect = await api.send("POST", `/api/Garden/${garden.id}/beds`, {
    name: "Rect Bed", shapeType: "rectangle", geometry: { width: 3, length: 1.5 },
    sunlightHours: 6, positionX: 0, positionY: 0, rotationDeg: 0,
  });
  expect(rect.status()).toBe(201);
  const round = await api.send("POST", `/api/Garden/${garden.id}/beds`, {
    name: "Round Bed", shapeType: "circle", geometry: { radius: 1 },
    sunlightHours: 6, positionX: 6, positionY: 3, rotationDeg: 0,
  });
  expect(round.status()).toBe(201);
  await loginUi(page, user);

  const rectBed = page.getByLabel("Rect Bed");
  const roundBed = page.getByLabel("Round Bed");
  const zoomToBed = page.getByRole("button", { name: "Zoom to bed" });

  await test.step("1. On Home, choose Garden Assistant", async () => {
    await page.getByText("Garden Assistant", { exact: true }).click();

    await expect(page.getByRole("heading", { name: `${farm.name} garden` })).toBeVisible();
    await expect(page.getByText("This garden has no beds yet.")).toHaveCount(0);
    await expect(rectBed.locator("rect")).toHaveCount(1);
    await expect(roundBed.locator("circle")).toHaveCount(1);
    await expect(rectBed).toHaveAttribute("data-selected", "false");
    await expect(roundBed).toHaveAttribute("data-selected", "false");
    await expect(zoomToBed).toBeDisabled();
    await shot(page, "both beds drawn, none selected");
  });

  await test.step("2. Click the round bed", async () => {
    await roundBed.locator("circle").click();

    await expect(roundBed).toHaveAttribute("data-selected", "true");
    await expect(rectBed).toHaveAttribute("data-selected", "false");
    await expect(zoomToBed).toBeEnabled();
    await shot(page, "round bed selected");
  });

  await test.step("3. Click an empty part of the canvas", async () => {
    const box = (await page.getByTestId("garden-canvas").boundingBox())!;
    await page.mouse.click(box.x + box.width - 20, box.y + 20);

    await expect(roundBed).toHaveAttribute("data-selected", "false");
    await expect(rectBed).toHaveAttribute("data-selected", "false");
    await expect(zoomToBed).toBeDisabled();
    await shot(page, "selection cleared");
  });
});
