import { useEffect, useMemo, useRef } from "react";
import { observer } from "mobx-react-lite";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import { GardenViewModel } from "../viewModels/GardenViewModel";
import { BedShapeElement } from "../components/Garden/BedShapeElement";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import { ROTATION_HANDLE_OFFSET_PX } from "../viewModels/GardenViewModel";
import { worldToScreen, zoomPercent } from "../garden/gardenGeometry";
import type { UnitSystem } from "../garden/units";
import { formatLength, scaleBar } from "../garden/units";
import { DRAW_TOOLS, type ToolId } from "../garden/drawing";
import { BedDetailsPanel } from "../components/Garden/BedDetailsPanel";
import { BedDraftPanel } from "../components/Garden/BedDraftPanel";
import { session } from "../stores/SessionStore";
import { UnitSystemViewModel } from "../viewModels/UnitSystemViewModel";

const ARROWS: Record<string, [-1 | 0 | 1, -1 | 0 | 1]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

export const Garden = observer(() => {
  const activeFarmId = session.activeFarm?.id;
  const viewModel = useMemo(() => {
    const vm = new GardenViewModel(activeFarmId);
    vm.initialize();
    return vm;
  }, [activeFarmId]);

  const units = useMemo(() => new UnitSystemViewModel(), []);

  const canvasRef = useRef<HTMLDivElement>(null);

  // Track the canvas size, and wheel zoom needs a non-passive listener to stop the page scrolling.
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const measure = () => viewModel.setSize(el.clientWidth, el.clientHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      viewModel.wheel(e.deltaY, e.deltaMode, { x: e.clientX - rect.left, y: e.clientY - rect.top });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      observer.disconnect();
      el.removeEventListener("wheel", onWheel);
    };
  }, [viewModel]);

  // Space + drag pans. Ignore the key while typing in a field or pressing a button.
  useEffect(() => {
    const isTyping = (t: EventTarget | null) =>
      t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(t.tagName));
    const isEditing = (t: EventTarget | null) =>
      t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));
    const down = (e: KeyboardEvent) => {
      if (e.key === "Escape") viewModel.escape();
      const arrow = ARROWS[e.key];
      if (arrow && !e.altKey && !e.ctrlKey && !e.metaKey && !isEditing(e.target) && viewModel.nudge(arrow[0], arrow[1])) {
        e.preventDefault();
      }
      if (e.code === "Space" && !isTyping(e.target)) {
        e.preventDefault();
        viewModel.setSpaceDown(true);
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space") viewModel.setSpaceDown(false);
    };
    const blur = () => viewModel.setSpaceDown(false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [viewModel]);

  const localPoint = (e: React.PointerEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const { viewport } = viewModel;
  const bar = scaleBar(viewport.scale, session.unitSystem);
  const cursor = viewModel.isPanning
    ? "grabbing"
    : viewModel.isSpaceDown
      ? "grab"
      : viewModel.tool !== "select"
        ? "crosshair"
        : "default";
  const rotation = viewModel.rotationHandle;
  const handle =
    rotation && viewModel.tool === "select" && !viewModel.pending
      ? (() => {
          const from = worldToScreen(rotation.anchor, viewport);
          return {
            from,
            to: {
              x: from.x + rotation.direction.x * ROTATION_HANDLE_OFFSET_PX,
              y: from.y + rotation.direction.y * ROTATION_HANDLE_OFFSET_PX,
            },
          };
        })()
      : null;
  const preview = viewModel.liveDraft ?? viewModel.pending;
  const previewShape = preview?.shape.kind === "rectangle" || preview?.shape.kind === "circle" ? preview.shape : null;
  const previewHalfHeight = previewShape ? (previewShape.kind === "circle" ? previewShape.radius : previewShape.length / 2) : 0;

  return (
    <div className="garden-page" style={{ width: "100%", maxWidth: 1200 }}>
      <Stack spacing={2}>
        <Typography variant="h4" component="h1" align="center">
          {session.activeFarm?.name ? `${session.activeFarm.name} garden` : "Garden"}
        </Typography>
        {viewModel.errorMessage && <Alert severity="error">{viewModel.errorMessage}</Alert>}
        {units.errorMessage && <Alert severity="error">{units.errorMessage}</Alert>}
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }} role="toolbar" aria-label="Garden view">
          <IconButton aria-label="Zoom out" onClick={viewModel.zoomOut}>
            <RemoveIcon />
          </IconButton>
          <Typography aria-label="Zoom level" sx={{ minWidth: 56, textAlign: "center" }}>
            {zoomPercent(viewport.scale)}%
          </Typography>
          <IconButton aria-label="Zoom in" onClick={viewModel.zoomIn}>
            <AddIcon />
          </IconButton>
          <Button variant="outlined" size="small" onClick={viewModel.fitGarden}>
            Fit garden
          </Button>
          <Button variant="outlined" size="small" disabled={!viewModel.canZoomToBed} onClick={viewModel.zoomToBed}>
            Zoom to bed
          </Button>
          <ToggleButtonGroup
            exclusive
            size="small"
            aria-label="Tool"
            value={viewModel.tool}
            onChange={(_, value: ToolId | null) => value && viewModel.setTool(value)}
          >
            <ToggleButton value="select">Select</ToggleButton>
            {Object.values(DRAW_TOOLS).map((t) => (
              <ToggleButton key={t.id} value={t.id}>
                {t.label}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
          <ToggleButtonGroup
            exclusive
            size="small"
            aria-label="Units"
            value={session.unitSystem}
            onChange={(_, value: UnitSystem | null) => value && units.select(value)}
            sx={{ ml: "auto" }}
          >
            <ToggleButton value="imperial">Imperial</ToggleButton>
            <ToggleButton value="metric">Metric</ToggleButton>
          </ToggleButtonGroup>
        </Stack>
        <div
          ref={canvasRef}
          data-testid="garden-canvas"
          style={{
            position: "relative",
            width: "100%",
            height: "min(70vh, 640px)",
            minHeight: 320,
            border: "1px solid #bbb",
            borderRadius: 4,
            background: "#f4f1e8",
            overflow: "hidden",
            touchAction: "none",
            userSelect: "none",
            outline: "none",
            cursor,
          }}
          tabIndex={-1}
          onPointerDown={(e) => {
            // Take focus so a focused toolbar button doesn't swallow the Space key used for panning.
            canvasRef.current?.focus({ preventScroll: true });
            const captured = viewModel.pointerDown(e.pointerId, e.pointerType, e.button, localPoint(e));
            if (captured) {
              e.preventDefault();
              canvasRef.current?.setPointerCapture(e.pointerId);
            }
          }}
          onPointerMove={(e) => viewModel.pointerMove(e.pointerId, localPoint(e), e.shiftKey)}
          onPointerUp={(e) => viewModel.pointerUp(e.pointerId)}
          onPointerCancel={(e) => viewModel.pointerUp(e.pointerId, true)}
          onAuxClick={(e) => e.preventDefault()}
        >
          <svg width="100%" height="100%" role="img" aria-label="Garden beds" style={{ display: "block" }}>
            {/* Clicking empty canvas clears the selection, unless that click ended a pan/pinch. */}
            <rect
              width="100%"
              height="100%"
              fill="transparent"
              onClick={() => !viewModel.isGesturing && viewModel.selectBed(null)}
            />
            <g transform={`translate(${viewport.offsetX} ${viewport.offsetY}) scale(${viewport.scale})`}>
              {viewModel.beds.map((bed) => {
                const { position, rotationDeg } = bed.placement;
                const selected = bed.id === viewModel.selectedBedId;
                return (
                  <g
                    key={bed.id}
                    data-testid={`garden-bed-${bed.id}`}
                    data-selected={selected}
                    aria-label={bed.name}
                    transform={`translate(${position.x} ${position.y}) rotate(${rotationDeg})`}
                    style={{ cursor: viewModel.isSpaceDown ? undefined : "pointer" }}
                    onPointerDown={(e) => viewModel.beginMove(bed.id, e.pointerId, e.pointerType, e.button, localPoint(e))}
                    onClick={(e) => {
                      e.stopPropagation();
                      viewModel.selectBed(bed.id);
                    }}
                  >
                    <BedShapeElement bed={bed} selected={selected} overlapping={viewModel.overlappingBedIds.has(bed.id)} />
                  </g>
                );
              })}
              {previewShape && preview && (
                (() => {
                  const common = {
                    "data-testid": "bed-draft-preview",
                    fill: "#6b7f4b",
                    fillOpacity: 0.35,
                    stroke: "#3f4d2b",
                    strokeWidth: 2,
                    strokeDasharray: "6 4",
                    vectorEffect: "non-scaling-stroke" as const,
                    pointerEvents: "none" as const,
                  };
                  return previewShape.kind === "circle" ? (
                    <circle {...common} cx={preview.position.x} cy={preview.position.y} r={previewShape.radius} />
                  ) : (
                    <rect
                      {...common}
                      x={preview.position.x - previewShape.width / 2}
                      y={preview.position.y - previewShape.length / 2}
                      width={previewShape.width}
                      height={previewShape.length}
                    />
                  );
                })()
              )}
            </g>
            {previewShape && preview && viewModel.drawing && (
              <text
                data-testid="bed-draft-size"
                x={preview.position.x * viewport.scale + viewport.offsetX}
                y={(preview.position.y - previewHalfHeight) * viewport.scale + viewport.offsetY - 8}
                textAnchor="middle"
                fontSize={13}
                fill="#1f2a12"
                pointerEvents="none"
              >
                {previewShape.kind === "circle"
                  ? `Ø ${formatLength(previewShape.radius * 2, session.unitSystem)}`
                  : `${formatLength(previewShape.width, session.unitSystem)} × ${formatLength(previewShape.length, session.unitSystem)}`}
              </text>
            )}
            {handle && (
              <g data-testid="bed-rotate-handle" style={{ cursor: "grab" }}>
                <line
                  x1={handle.from.x}
                  y1={handle.from.y}
                  x2={handle.to.x}
                  y2={handle.to.y}
                  stroke="#d9a441"
                  strokeWidth={2}
                  pointerEvents="none"
                />
                <circle
                  cx={handle.to.x}
                  cy={handle.to.y}
                  r={8}
                  fill="#fff"
                  stroke="#d9a441"
                  strokeWidth={3}
                  role="button"
                  aria-label="Rotate bed"
                  onPointerDown={(e) => viewModel.beginRotate(e.pointerId, e.button)}
                />
              </g>
            )}
            {viewModel.beds.map((bed) => (
              <text
                key={bed.id}
                x={bed.placement.position.x * viewport.scale + viewport.offsetX}
                y={bed.placement.position.y * viewport.scale + viewport.offsetY}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={13}
                fill="#1f2a12"
                pointerEvents="none"
              >
                {bed.name}
              </text>
            ))}
          </svg>
          {viewModel.isLoading && (
            <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}>
              <CircularProgress aria-label="Loading garden" />
            </div>
          )}
          {viewModel.selectedBed && !viewModel.pending && <BedDetailsPanel viewModel={viewModel} bed={viewModel.selectedBed} />}
          {viewModel.pending && <BedDraftPanel viewModel={viewModel} draft={viewModel.pending} />}
          {viewModel.isEmpty && !viewModel.pending && !viewModel.drawing && (
            <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", pointerEvents: "none" }}>
              <Typography color="text.secondary" data-testid="garden-empty">
                This garden has no beds yet. Draw your first bed to get started.
              </Typography>
            </div>
          )}
          <div
            data-testid="garden-scale-bar"
            style={{ position: "absolute", left: 12, bottom: 12, pointerEvents: "none", fontSize: 12 }}
          >
            <div style={{ width: bar.widthPx, height: 6, borderBottom: "2px solid #333", borderLeft: "2px solid #333", borderRight: "2px solid #333" }} />
            <div>{bar.label}</div>
          </div>
        </div>
        <Typography variant="caption" color="text.secondary">
          Pick Rectangle (drag corner to corner) or Circle (drag from the centre outward) to draw a bed; Esc cancels. Click a bed to select it, drag to move it, drag the handle to rotate (hold Shift for free rotation), and use the arrow keys to nudge. Scroll or pinch to zoom. Hold Space and drag, or middle-drag, to pan; on touch, drag with two fingers.
        </Typography>
      </Stack>
    </div>
  );
});
