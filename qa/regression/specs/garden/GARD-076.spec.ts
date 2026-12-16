// case-sha256: d540e63b9a61717fb45a575303104aa536ee9a0563565904d2f9ffe587810d21
// Regression case GARD-076, compiled from qa/regression/cases/garden/GARD-076.md. The case is the source of truth:
// change it there, then recompile this spec (/regression-case GARD-076) and re-stamp the hash below.
// case-sha256: <filled in by stamp>
import { test, expect, newUser, createFarm, apiAs, loginUi } from "../../../fixtures";

const setup = async (request: any) => {
  const user = await newUser(request, "reg-icons");
  const farm = await createFarm(request, user);
  const api = apiAs(request, user);
  const garden = await (await api.get(`/api/Garden/farm/${farm.id}`)).json();
  const res = await api.send("POST", `/api/Garden/${garden.id}/beds`, {
    name: "Alpha Bed", shapeType: "rectangle", geometry: { width: 4, length: 3 }, sunlightHours: 6, positionX: 0, positionY: 0, rotationDeg: 0,
  });
  expect(res.status()).toBe(201);
  const bed = await res.json();
  let x = -1;
  for (const name of ["Tomato", "Kohlrabi"]) {
    const crops = await api.get(`/api/Crop?search=${name}`);
    expect(crops.status()).toBe(200);
    const crop = ((await crops.json()) as Array<{ id: number; name: string }>).find((c) => c.name === name);
    expect(crop, `crop ${name} is seeded`).toBeTruthy();
    const p = await api.send("POST", `/api/Garden/${garden.id}/beds/${bed.id}/plantings`, {
      cropTypeId: crop!.id, shapeType: "rectangle", geometry: { width: 1, length: 1, x, y: 0 },
    });
    expect(p.status()).toBe(201);
    x += 2;
  }
  return { user, bedId: bed.id as number };
};

test("GARD-076: Plants are drawn with their crop's own icon, or its family's icon when it has none", async ({ page, request, shot }) => {
  const { user, bedId } = await setup(request);
  await loginUi(page, user);

  await test.step("1. On Home, choose Garden Assistant", async () => {
    await page.getByText("Garden Assistant", { exact: true }).click();
    const plants = page.getByTestId(`bed-plants-${bedId}`);
    await expect(plants).toBeAttached();
    await expect(plants.locator("use[href='#crop-icon-tomato']").first()).toBeAttached();
    await expect(plants.locator("use[href='#crop-icon-brassicaceae']").first()).toBeAttached();
    await expect(plants.locator("use[href='#crop-icon-generic']")).toHaveCount(0);
    await expect(page.locator("#crop-icon-tomato")).toBeAttached();
    await expect(page.locator("#crop-icon-brassicaceae")).toBeAttached();
    await shot(page, "tomato and kohlrabi plants drawn with their icons");
  });
});
