// case-sha256: 1d28645bc642aacad48b98a679570a97c444c6ce800901bda98b19dbd4f7567d
// Regression case GARD-036, compiled from qa/regression/cases/garden/GARD-036.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-036) and re-stamp the hash below.
// case-sha256: x
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

test("GARD-036: Clicking empty canvas deselects the selected bed while a draw tool is active", async ({ page, request, shot }) => {
  const user = await newUser(request, "reg-garden-deselect");
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  const created = await api.send("POST", `/api/Garden/${garden.id}/beds`, {
    name: "Alpha Bed", shapeType: "rectangle", geometry: { width: 3, length: 1.5 },
    sunlightHours: 6, positionX: 0, positionY: 0, rotationDeg: 0,
  });
  expect(created.status()).toBe(201);
  await loginUi(page, user);

  const tool = (name: string) => page.getByRole("group", { name: "Tool" }).getByRole("button", { name });
  const bed = page.getByLabel("Alpha Bed");
  const zoomToBed = page.getByRole("button", { name: "Zoom to bed" });
  const newBedHeading = page.getByRole("heading", { name: "New bed" });
  const bedCount = async () => {
    const res = await api.get(`/api/Garden/${garden.id}/beds`);
    expect(res.status()).toBe(200);
    return (await res.json()).length;
  };
  const clickEmpty = async () => {
    const box = (await page.getByTestId("garden-canvas").boundingBox())!;
    await page.mouse.click(box.x + 20, box.y + box.height / 2);
  };
  const selectBed = async () => {
    const box = (await bed.locator("rect").boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };

  await test.step("1. On Home, choose Garden Assistant, press Rectangle in the toolbar and click Alpha Bed", async () => {
    await page.getByText("Garden Assistant", { exact: true }).click();
    await tool("Rectangle").click();
    await selectBed();

    await expect(bed).toHaveAttribute("data-selected", "true");
    await expect(tool("Rectangle")).toHaveAttribute("aria-pressed", "true");
    await shot(page, "bed selected with the Rectangle tool");
  });

  await test.step("2. Click an empty part of the canvas", async () => {
    await clickEmpty();

    await expect(bed).toHaveAttribute("data-selected", "false");
    await expect(zoomToBed).toBeDisabled();
    await expect(tool("Rectangle")).toHaveAttribute("aria-pressed", "true");
    await expect(newBedHeading).toHaveCount(0);
    expect(await bedCount()).toBe(1);
    await shot(page, "bed deselected with the Rectangle tool");
  });

  await test.step("3. Press Circle in the toolbar, click Alpha Bed, then click an empty part of the canvas", async () => {
    await tool("Circle").click();
    await selectBed();
    await expect(bed).toHaveAttribute("data-selected", "true");
    await clickEmpty();

    await expect(bed).toHaveAttribute("data-selected", "false");
    await expect(newBedHeading).toHaveCount(0);
    expect(await bedCount()).toBe(1);
    await shot(page, "bed deselected with the Circle tool");
  });

  await test.step("4. Press Polygon in the toolbar, click Alpha Bed, then click an empty part of the canvas", async () => {
    await tool("Polygon").click();
    await selectBed();
    await expect(bed).toHaveAttribute("data-selected", "true");
    await clickEmpty();

    await expect(bed).toHaveAttribute("data-selected", "false");
    await shot(page, "bed deselected with the Polygon tool");
  });
});
