/**
 * Prototype (garden-canvas-restyle): the real Garden page with an in-browser fake API, so the restyle can be reviewed with
 * no backend, database or sign-in. Open http://localhost:5173/prototype/garden.html under `npm run dev`.
 *
 * Every request the page makes is answered here from a seeded garden; edits (moves, new beds, plantings) are kept in memory
 * until the page reloads. Nothing here is used by the app itself.
 */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import type { AxiosAdapter, InternalAxiosRequestConfig } from "axios";
import { runInAction } from "mobx";
import csvText from "../../../HomeSteadier.Database/Seeds/crop_types.csv?raw";
import "../index.css";
import { theme } from "../theme";
import { httpClient } from "../api/httpClient";
import { session } from "../stores/SessionStore";
import { Garden } from "../pages/Garden";
import type { GardenBedResponse } from "../models/response/GardenBedResponse";
import type { PlantingAreaResponse } from "../models/response/PlantingAreaResponse";
import type { CropTypeResponse } from "../models/response/CropTypeResponse";

const crops: CropTypeResponse[] = csvText
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((line: string, i: number) => {
    const [name, genus, family, spacing, sun] = line.split(",");
    return { id: i + 1, name, genus, family, spacingInches: spacing ? Number(spacing) : null, sunlightRequirementHours: sun ? Number(sun) : null };
  });
const crop = (name: string) => crops.find((c) => c.name === name)!;

let nextId = 1000;
const rect = (bedId: number, name: string, x: number, y: number, width: number, length: number): PlantingAreaResponse => ({
  id: nextId++,
  gardenBedId: bedId,
  cropTypeId: crop(name).id,
  cropName: name,
  spacingInches: crop(name).spacingInches,
  shapeType: "rectangle",
  geometry: { x, y, width, length },
});
const poly = (bedId: number, name: string, vertices: [number, number][]): PlantingAreaResponse => ({
  id: nextId++,
  gardenBedId: bedId,
  cropTypeId: crop(name).id,
  cropName: name,
  spacingInches: crop(name).spacingInches,
  shapeType: "polygon",
  geometry: { vertices: vertices.map(([x, y]) => ({ x, y })) },
});

const hexagon = (r: number): { x: number; y: number }[] =>
  Array.from({ length: 6 }, (_, i) => ({ x: Math.cos((i * Math.PI) / 3) * r, y: Math.sin((i * Math.PI) / 3) * r }));

const beds: GardenBedResponse[] = [
  {
    id: 1, name: "Tomato Bed", shapeType: "rectangle", geometry: { width: 1.2, length: 2.4 }, positionX: 0, positionY: 0, rotationDeg: 0, sunlightHours: 8,
    plantings: [rect(1, "Tomato", 0, -0.6, 1.2, 1.2), rect(1, "Basil", 0, 0.35, 1.2, 0.5), rect(1, "Pepper", 0, 0.9, 1.2, 0.6)],
  },
  {
    id: 2, name: "Salad Bed", shapeType: "rectangle", geometry: { width: 1.2, length: 2.4 }, positionX: 1.7, positionY: 0, rotationDeg: 0, sunlightHours: 6,
    plantings: [
      rect(2, "Lettuce", 0, -0.85, 1.2, 0.7),
      rect(2, "Carrot", -0.3, 0, 0.6, 1.0),
      rect(2, "Radish", 0.3, 0, 0.6, 1.0),
      rect(2, "Onion", 0, 0.85, 1.2, 0.7),
    ],
  },
  {
    id: 3, name: "Three Sisters", shapeType: "circle", geometry: { radius: 2.1 }, positionX: 5.2, positionY: 0.4, rotationDeg: 0, sunlightHours: 8,
    plantings: [
      rect(3, "Corn", 0, -0.5, 1.0, 1.0),
      rect(3, "Pole Bean", 0, -1.25, 1.4, 0.4),
      rect(3, "Butternut Squash", -0.75, 0.95, 1.0, 1.0),
      rect(3, "Pumpkin", 0.8, 0.9, 1.25, 1.25),
    ],
  },
  {
    id: 4, name: "Herb Spiral", shapeType: "polygon", geometry: { vertices: hexagon(1.1) }, positionX: 1.5, positionY: 2.8, rotationDeg: 0, sunlightHours: 7,
    plantings: [
      poly(4, "Basil", [[0, 0], [1.1, 0], [0.55, -0.953]]),
      poly(4, "Thyme", [[0, 0], [0.55, -0.953], [-0.55, -0.953]]),
      poly(4, "Parsley", [[0, 0], [-0.55, -0.953], [-1.1, 0]]),
      poly(4, "Chives", [[0, 0], [-1.1, 0], [-0.55, 0.953]]),
      poly(4, "Cilantro", [[0, 0], [-0.55, 0.953], [0.55, 0.953]]),
      poly(4, "Dill", [[0, 0], [0.55, 0.953], [1.1, 0]]),
    ],
  },
  {
    id: 5, name: "Brassica Bed", shapeType: "rectangle", geometry: { width: 0.9, length: 3 }, positionX: -1.6, positionY: 1.4, rotationDeg: 12, sunlightHours: 6,
    plantings: [rect(5, "Kale", 0, -1.0, 0.9, 1.0), rect(5, "Cabbage", 0, 0, 0.9, 1.0), rect(5, "Broccoli", 0, 0.85, 0.9, 0.7)],
  },
  {
    id: 6, name: "Berry Patch", shapeType: "rectangle", geometry: { width: 2.4, length: 0.9 }, positionX: 2.2, positionY: 5.0, rotationDeg: -8, sunlightHours: 8,
    plantings: [rect(6, "Strawberry", -0.5, 0, 1.4, 0.9), rect(6, "Garlic", 0.75, 0, 0.9, 0.9)],
  },
];

const ok = (config: InternalAxiosRequestConfig, data: unknown, status = 200) =>
  Promise.resolve({ data, status, statusText: "OK", headers: {}, config });

const body = (config: InternalAxiosRequestConfig) => (typeof config.data === "string" ? JSON.parse(config.data) : (config.data ?? {}));

const fakeApi: AxiosAdapter = async (config) => {
  const url = (config.url ?? "").replace(/^https?:\/\/[^/]+/, "");
  const method = (config.method ?? "get").toLowerCase();
  await new Promise((r) => setTimeout(r, 120)); // feel like a network
  let m: RegExpMatchArray | null;
  if (method === "get" && /^\/api\/Garden\/farm\/\d+$/.test(url)) return ok(config, { id: 1, farmId: 1, name: "Prototype garden" });
  if (method === "get" && url === "/api/Garden/1/beds") return ok(config, structuredClone(beds));
  if (method === "post" && url === "/api/Garden/1/beds") {
    const bed = { ...body(config), id: nextId++, plantings: [] };
    beds.push(bed);
    return ok(config, bed, 201);
  }
  if ((m = url.match(/^\/api\/Garden\/1\/beds\/(\d+)$/))) {
    const i = beds.findIndex((b) => b.id === Number(m![1]));
    if (method === "delete") {
      beds.splice(i, 1);
      return ok(config, null, 204);
    }
    beds[i] = { ...beds[i], ...body(config) };
    return ok(config, beds[i]);
  }
  if ((m = url.match(/^\/api\/Garden\/1\/beds\/(\d+)\/plantings(?:\/(\d+))?$/))) {
    const bed = beds.find((b) => b.id === Number(m![1]))!;
    bed.plantings ??= [];
    if (method === "delete") {
      bed.plantings = bed.plantings.filter((p) => p.id !== Number(m![2]));
      return ok(config, null, 204);
    }
    const req = body(config);
    const c = crops.find((x) => x.id === Number(req.cropTypeId));
    const p: PlantingAreaResponse = { ...req, id: m[2] ? Number(m[2]) : nextId++, gardenBedId: bed.id, cropName: c?.name, spacingInches: c?.spacingInches };
    bed.plantings = [...bed.plantings.filter((x) => x.id !== p.id), p];
    return ok(config, p, m[2] ? 200 : 201);
  }
  if (method === "get" && url === "/api/Crop") {
    const q = String(config.params?.search ?? "").toLowerCase();
    return ok(config, crops.filter((c) => c.name!.toLowerCase().includes(q)).slice(0, Number(config.params?.limit ?? 20)));
  }
  if (url.startsWith("/api/Users")) return ok(config, {});
  return Promise.reject(Object.assign(new Error(`Prototype fake API has no route for ${method.toUpperCase()} ${url}`), { config }));
};

httpClient.defaults.adapter = fakeApi;
runInAction(() => {
  session.user = { id: 1, email: "demo@example.com", unitSystem: "imperial" } as typeof session.user;
});
session.setActiveFarm({ id: 1, name: "Prototype Farm" });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <div style={{ padding: 24, display: "flex", justifyContent: "center", background: "#f6f2e7", minHeight: "100vh" }}>
        <Garden />
      </div>
    </ThemeProvider>
  </StrictMode>,
);
