import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { observer } from "mobx-react-lite";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Html, OrbitControls, Sky } from "@react-three/drei";
import * as THREE from "three";
import { layoutPlants, type PlacedPlant } from "../../garden/plantLayout";
import {
  BED_HEIGHT,
  FRAME_THICKNESS,
  SOIL_DROP,
  bedOutline,
  plantModel,
  plantNoise,
  stepCamera,
  type CameraLimits,
  type PlantModel,
  type Primitive,
} from "../../garden/garden3d";
import type { Point } from "../../garden/gardenGeometry";
import type { GardenBed, GardenViewModel } from "../../viewModels/GardenViewModel";

/**
 * Prototype (garden-canvas-restyle): a read-only 3D view of the garden. Beds are raised timber frames filled with soil, and
 * every plant the 2D plan lays out (same `layoutPlants`) is drawn as a small low-poly model, instanced per crop part so a
 * full garden stays a handful of draw calls. Click a bed to select it (the details panel still opens); drag to orbit,
 * scroll to zoom, right-drag to pan. Editing stays in 2D.
 */

// ---------- procedural textures (made once, on first use) ----------
const canvasTexture = (size: number, paint: (ctx: CanvasRenderingContext2D, size: number) => void, repeat: number) => {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  paint(c.getContext("2d")!, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

const rand = (() => {
  let s = 7;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
})();

let textures: { grass: THREE.Texture; soil: THREE.Texture; wood: THREE.Texture } | null = null;
const getTextures = () =>
  (textures ??= {
    grass: canvasTexture(256, (g, n) => {
      g.fillStyle = "#7aa54e";
      g.fillRect(0, 0, n, n);
      for (let i = 0; i < 2600; i++) {
        g.strokeStyle = ["#6a9443", "#8cb85c", "#5d8538", "#9cc46c"][i % 4];
        g.lineWidth = 1;
        const x = rand() * n;
        const y = rand() * n;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + (rand() - 0.5) * 3, y - 2 - rand() * 4);
        g.stroke();
      }
    }, 1),
    soil: canvasTexture(256, (g, n) => {
      g.fillStyle = "#5a3b22";
      g.fillRect(0, 0, n, n);
      for (let i = 0; i < 1800; i++) {
        g.fillStyle = ["#3e2715", "#7a5434", "#4d321c", "#916a46"][i % 4];
        g.globalAlpha = 0.4 + rand() * 0.6;
        g.beginPath();
        g.ellipse(rand() * n, rand() * n, 0.6 + rand() * 2.2, 0.5 + rand() * 1.4, rand() * Math.PI, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
    }, 2),
    wood: canvasTexture(256, (g, n) => {
      g.fillStyle = "#b08152";
      g.fillRect(0, 0, n, n);
      for (let y = 0; y < n; y += 2) {
        g.globalAlpha = 0.08 + rand() * 0.18;
        g.fillStyle = rand() > 0.5 ? "#7a5230" : "#d1a575";
        g.fillRect(0, y, n, 1 + rand() * 2);
      }
      g.globalAlpha = 0.6;
      g.fillStyle = "#5e3c1f";
      g.fillRect(0, n / 2, n, 2); // seam between two boards
      g.globalAlpha = 1;
    }, 2),
  });

// ---------- shared geometry and material ----------
const PRIMITIVES: Record<Primitive, THREE.BufferGeometry> = {
  sphere: new THREE.IcosahedronGeometry(1, 1),
  leaf: new THREE.SphereGeometry(1, 10, 6),
  cone: new THREE.ConeGeometry(1, 1, 5).translate(0, 0.5, 0),
  cylinder: new THREE.CylinderGeometry(1, 1, 1, 6).translate(0, 0.5, 0),
};
const PLANT_MATERIAL = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.85, flatShading: true });

const toShape = (points: Point[], hole?: Point[]) => {
  // Plan y becomes -shape y so that, after rotateX(-90°), it lands on +z.
  const s = new THREE.Shape(points.map((p) => new THREE.Vector2(p.x, -p.y)));
  if (hole) s.holes.push(new THREE.Path(hole.map((p) => new THREE.Vector2(p.x, -p.y))));
  return s;
};

const extrude = (shape: THREE.Shape, depth: number) =>
  new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 48 }).rotateX(-Math.PI / 2);

// ---------- plants ----------
const tmp = { m: new THREE.Matrix4(), part: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(0, 0, 0, "YXZ"), v: new THREE.Vector3(), s: new THREE.Vector3(), c: new THREE.Color() };

/** One crop's part (e.g. "tomato foliage") for every plant of that crop in a bed, as a single instanced mesh. */
const PlantPartMesh = ({ plants, model, partIndex, soilY }: { plants: PlacedPlant[]; model: PlantModel; partIndex: number; soilY: number }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const part = model.parts[partIndex];
  const count = plants.length * part.instances.length;
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    let k = 0;
    const base = new THREE.Color(part.colour);
    for (const p of plants) {
      const size = 0.85 + plantNoise(p.x, p.y, 2) * 0.25;
      const d = p.diameter * size;
      const h = Math.max(model.height * size, 0.05);
      const yaw = plantNoise(p.x, p.y, 1) * Math.PI * 2;
      const plant = new THREE.Matrix4().compose(new THREE.Vector3(p.x, soilY, p.y), tmp.q.setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(1, 1, 1));
      const shade = 0.88 + plantNoise(p.x, p.y, 3) * 0.24;
      for (const inst of part.instances) {
        tmp.e.set(inst.r?.[0] ?? 0, inst.r?.[1] ?? 0, inst.r?.[2] ?? 0, "YXZ");
        tmp.part.compose(
          tmp.v.set(inst.p[0] * d, inst.p[1] * h, inst.p[2] * d),
          tmp.q.setFromEuler(tmp.e),
          tmp.s.set(inst.s[0] * d, inst.s[1] * (inst.round ? d : h), inst.s[2] * d),
        );
        mesh.setMatrixAt(k, tmp.m.multiplyMatrices(plant, tmp.part));
        mesh.setColorAt(k, tmp.c.copy(base).multiplyScalar(shade));
        k++;
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [plants, model, part, soilY]);
  if (count === 0) return null;
  return <instancedMesh key={count} ref={ref} args={[PRIMITIVES[part.primitive], PLANT_MATERIAL, count]} castShadow receiveShadow />;
};

const BedPlants = ({ bed, soilY }: { bed: GardenBed; soilY: number }) => {
  const key = JSON.stringify([bed.placement.shape, bed.plantings.map((p) => [p.id, p.cropTypeId, p.spacingInches, p.shape])]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const plants = useMemo(() => layoutPlants(bed.plantings, bed.placement.shape), [key]);
  const byCrop = useMemo(() => {
    const names = new Map(bed.plantings.map((p) => [p.cropTypeId, p.cropName]));
    const groups = new Map<number, PlacedPlant[]>();
    for (const p of plants) groups.set(p.cropId, [...(groups.get(p.cropId) ?? []), p]);
    return [...groups].map(([cropId, list]) => ({ cropId, plants: list, model: plantModel(names.get(cropId)) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plants]);
  return (
    <group>
      {byCrop.map(({ cropId, plants: list, model }) =>
        model.parts.map((_, i) => <PlantPartMesh key={`${cropId}-${i}`} plants={list} model={model} partIndex={i} soilY={soilY} />),
      )}
    </group>
  );
};

// ---------- beds ----------
const Bed = observer(({ bed, selected, onSelect }: { bed: GardenBed; selected: boolean; onSelect: (id: number) => void }) => {
  const { shape, position, rotationDeg } = bed.placement;
  const tex = getTextures();
  const shapeKey = JSON.stringify(shape);
  const geo = useMemo(() => {
    const inner = bedOutline(shape, 0);
    const outer = bedOutline(shape, FRAME_THICKNESS);
    return {
      frame: extrude(toShape(outer, inner), BED_HEIGHT),
      soil: extrude(toShape(inner), BED_HEIGHT - SOIL_DROP),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shapeKey]);
  const click = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 4) return; // the end of an orbit drag, not a click
    e.stopPropagation();
    onSelect(bed.id);
  };
  return (
    <group position={[position.x, 0, position.y]} rotation={[0, (-rotationDeg * Math.PI) / 180, 0]}>
      <mesh geometry={geo.frame} castShadow receiveShadow onClick={click}>
        <meshStandardMaterial map={tex.wood} roughness={0.9} color={selected ? "#ffd27a" : "#ffffff"} emissive={selected ? "#5a3a00" : "#000000"} />
      </mesh>
      <mesh geometry={geo.soil} receiveShadow onClick={click}>
        <meshStandardMaterial map={tex.soil} roughness={1} />
      </mesh>
      <BedPlants bed={bed} soilY={BED_HEIGHT - SOIL_DROP} />
      <Html position={[0, BED_HEIGHT + 0.45, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
        <div
          data-testid={`garden-3d-label-${bed.id}`}
          style={{
            whiteSpace: "nowrap",
            padding: "2px 10px",
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 600,
            color: "#2b1d0e",
            background: selected ? "#ffe2a3" : "rgba(255, 253, 246, 0.92)",
            boxShadow: "0 1px 4px rgba(30, 20, 8, 0.35)",
          }}
        >
          {bed.name}
        </div>
      </Html>
    </group>
  );
});

// ---------- scene ----------
const gardenBounds = (beds: GardenBed[]) => {
  if (beds.length === 0) return { cx: 0, cz: 0, size: 6 };
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const b of beds) {
    for (const p of bedOutline(b.placement.shape, FRAME_THICKNESS, 16)) {
      const th = (b.placement.rotationDeg * Math.PI) / 180;
      const x = b.placement.position.x + p.x * Math.cos(th) - p.y * Math.sin(th);
      const z = b.placement.position.y + p.x * Math.sin(th) + p.y * Math.cos(th);
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    }
  }
  return { cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, size: Math.max(maxX - minX, maxZ - minZ, 2) };
};

/** Puts the camera south of the garden looking north, whenever the set of beds (and so the garden's extent) changes. */
const FrameCamera = ({ cx, cz, size }: { cx: number; cz: number; size: number }) => {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; update: () => void } | null;
  useEffect(() => {
    camera.position.set(cx + size * 0.15, size * 0.75 + 1.5, cz + size * 1.05 + 1.5);
    controls?.target.set(cx, 0.2, cz);
    controls?.update();
  }, [camera, controls, cx, cz, size]);
  return null;
};

/**
 * Moves the camera while camera keys are held (see `stepCamera` for the controls). The keys are tracked by the view model
 * from window key events; this only reads them once a frame and applies the step to the camera and the orbit controls.
 */
const KeyboardCamera = ({ keys, limits }: { keys: ReadonlySet<string>; limits: CameraLimits }) => {
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; update: () => void } | null;
  useFrame(({ camera }, delta) => {
    if (keys.size === 0 || !controls) return;
    const next = stepCamera({ position: camera.position, target: controls.target }, keys, Math.min(delta, 0.1), limits);
    if (!next) return;
    camera.position.set(next.position.x, next.position.y, next.position.z);
    controls.target.set(next.target.x, next.target.y, next.target.z);
    controls.update();
  });
  return null;
};

/** Sun from the upper left of the plan (north-west), so shadows fall down-right just as in the 2D view. */
const SUN_DIRECTION = new THREE.Vector3(-0.55, 1, -0.75).normalize();

const Garden3D = observer(({ viewModel }: { viewModel: GardenViewModel }) => {
  const beds = viewModel.beds;
  // Frame the camera once per set of beds, not on every edit, so orbiting isn't reset while you nudge a bed.
  const bedIds = beds.map((b) => b.id).join(",");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const bounds = useMemo(() => gardenBounds(beds), [bedIds]);
  const { cx, cz, size } = bounds;
  const sun = SUN_DIRECTION.clone().multiplyScalar(size * 1.5 + 8);
  const ground = Math.max(60, size * 8);
  const grass = getTextures().grass;
  const sunTarget = useMemo(() => new THREE.Object3D(), []);
  const limits: CameraLimits = { minDistance: 0.6, maxDistance: ground * 0.6, minPolar: 0.05, maxPolar: Math.PI / 2 - 0.06 };
  grass.repeat.set(ground / 1.5, ground / 1.5);
  return (
    <Canvas
      data-testid="garden-3d"
      shadows
      dpr={[1, 2]}
      camera={{ position: [cx + size * 0.15, size * 0.75 + 1.5, cz + size * 1.05 + 1.5], fov: 42, near: 0.05, far: ground * 2 }}
      onPointerMissed={() => viewModel.selectBed(null)}
      gl={{ antialias: true, toneMappingExposure: 1.15 }}
    >
      <Sky sunPosition={[SUN_DIRECTION.x * 100, SUN_DIRECTION.y * 60, SUN_DIRECTION.z * 100]} turbidity={6} rayleigh={1.2} mieCoefficient={0.004} mieDirectionalG={0.85} />
      <fog attach="fog" args={["#cfe0e8", ground * 0.35, ground * 0.95]} />
      <hemisphereLight args={["#e8f3ff", "#6b7a45", 1.25]} />
      <directionalLight
        position={[cx + sun.x, sun.y, cz + sun.z]}
        intensity={2.8}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-size}
        shadow-camera-right={size}
        shadow-camera-top={size}
        shadow-camera-bottom={-size}
        shadow-camera-near={0.5}
        shadow-camera-far={size * 6 + 30}
        target={sunTarget}
      />
      <primitive object={sunTarget} position={[cx, 0, cz]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0, cz]} receiveShadow>
        <planeGeometry args={[ground, ground]} />
        <meshStandardMaterial map={grass} roughness={1} />
      </mesh>
      {beds.map((bed) => (
        <Bed key={bed.id} bed={bed} selected={bed.id === viewModel.selectedBedId} onSelect={viewModel.selectBed} />
      ))}
      <FrameCamera cx={cx} cz={cz} size={size} />
      <KeyboardCamera keys={viewModel.cameraKeys} limits={limits} />
      <OrbitControls maxPolarAngle={limits.maxPolar} minDistance={limits.minDistance} maxDistance={limits.maxDistance} enableDamping makeDefault />
    </Canvas>
  );
});

export default Garden3D;
