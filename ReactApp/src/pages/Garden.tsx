import { useMemo, useRef } from "react";
import { observer } from "mobx-react-lite";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import { LoadingSpinner } from "../components/Layout/LoadingSpinner";
import IconButton from "@mui/material/IconButton";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import { GardenViewModel } from "../viewModels/GardenViewModel";
import { SnapGrid } from "../components/Garden/SnapGrid";
import { BedGrid } from "../components/Garden/BedGrid";
import { BedShapeElement } from "../components/Garden/BedShapeElement";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import { ROTATION_HANDLE_OFFSET_PX } from "../viewModels/GardenViewModel";
import { worldToScreen, zoomPercent } from "../garden/gardenGeometry";
import type { UnitSystem } from "../garden/units";
import { formatLength, scaleBar } from "../garden/units";
import { DRAW_TOOLS, type ToolId } from "../garden/drawing";
import { BedDetailsPanel } from "../components/Garden/BedDetailsPanel";
import { PolygonDraftOverlay } from "../components/Garden/PolygonDraftOverlay";
import { layoutBedLabels } from "../garden/labelLayout";
import { LabelPill } from "../components/Garden/LabelPill";
import { BedDimensionLabels } from "../components/Garden/BedDimensionLabels";
import { CropSymbols } from "../components/Garden/CropSymbols";
import { PlantingLayer } from "../components/Garden/PlantingLayer";
import { Rulers } from "../components/Garden/Rulers";
import { BedDraftPanel } from "../components/Garden/BedDraftPanel";
import { session } from "../stores/SessionStore";
import { UnitSystemViewModel } from "../viewModels/UnitSystemViewModel";
import { handleKey } from "../garden/shapeEdit";
import { useGardenCanvas } from "../garden/useGardenCanvas";

export const Garden = observer(() => {
  const activeFarmId = session.activeFarm?.id;
  const viewModel = useMemo(() => {
    const vm = new GardenViewModel(activeFarmId);
    vm.initialize();
    return vm;
  }, [activeFarmId]);

  const units = useMemo(() => new UnitSystemViewModel(), []);

  const canvasRef = useRef<HTMLDivElement>(null);

  useGardenCanvas(viewModel, canvasRef);

  const localPoint = (e: React.MouseEvent) => {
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
    rotation && !viewModel.pending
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
  const polygonPreviewShape = preview?.shape.kind === "polygon" ? preview.shape : null;
  const previewHalfHeight = previewShape ? (previewShape.kind === "circle" ? previewShape.radius : previewShape.length / 2) : 0;

  return (
    <div className="garden-page" style={{ width: "100%", maxWidth: 1200 }}>
      <Stack spacing={2}>
        <Typography variant="h4" component="h1" align="center">
          {session.activeFarm?.name ? `${session.activeFarm.name} garden` : "Garden"}
        </Typography>
        {viewModel.errorMessage && <Alert severity="error">{viewModel.errorMessage}</Alert>}
        {units.errorMessage && <Alert severity="error">{units.errorMessage}</Alert>}
        {viewModel.historyMessage && (
          <Alert severity="info" data-testid="history-message" onClose={viewModel.dismissHistoryMessage}>
            {viewModel.historyMessage}
          </Alert>
        )}
        {viewModel.isPasting && (
          <Alert severity="info" data-testid="paste-status">
            Copying…
          </Alert>
        )}
        {viewModel.pasteMessage && (
          <Alert severity="warning" data-testid="paste-message" onClose={viewModel.dismissPasteMessage}>
            {viewModel.pasteMessage}
          </Alert>
        )}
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
          <Button variant="outlined" size="small" aria-label="Undo" disabled={!viewModel.canUndo || viewModel.isUndoing} onClick={() => void viewModel.undo()}>
            Undo
          </Button>
          <Button variant="outlined" size="small" aria-label="Redo" disabled={!viewModel.canRedo || viewModel.isUndoing} onClick={() => void viewModel.redo()}>
            Redo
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
            <ToggleButton value="polygon">Polygon</ToggleButton>
            <ToggleButton value="ruler">Ruler</ToggleButton>
          </ToggleButtonGroup>
          <Button variant="outlined" size="small" disabled={viewModel.rulers.length === 0} onClick={viewModel.clearRulers}>
            Clear rulers
          </Button>
          <ToggleButton
            value="grid"
            size="small"
            aria-label="Grid"
            selected={viewModel.gridVisible}
            onChange={() => viewModel.setGridVisible(!viewModel.gridVisible)}
          >
            Grid
          </ToggleButton>
          <ToggleButton
            value="snapGrid"
            size="small"
            aria-label="Snap grid"
            selected={viewModel.snapGridVisible}
            onChange={() => viewModel.setSnapGridVisible(!viewModel.snapGridVisible)}
          >
            Snap grid
          </ToggleButton>
          <ToggleButton
            value="labels"
            size="small"
            aria-label="Labels"
            selected={viewModel.dimensionLabelsVisible}
            onChange={() => viewModel.setDimensionLabelsVisible(!viewModel.dimensionLabelsVisible)}
          >
            Labels
          </ToggleButton>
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
            <CropSymbols />
            {/* Clicking empty canvas clears the selection, unless that click ended a pan/pinch. */}
            <rect
              width="100%"
              height="100%"
              fill="transparent"
              onClick={() => !viewModel.isGesturing && viewModel.selectBed(null)}
            />
            {viewModel.snapGridVisible && viewModel.width > 0 && viewModel.height > 0 && (
              <SnapGrid
                viewport={viewport}
                width={viewModel.width}
                height={viewModel.height}
                system={session.unitSystem}
                shapes={[
                  ...viewModel.beds.map((b) => b.placement),
                  ...(preview ? [{ shape: preview.shape, position: preview.position, rotationDeg: 0 }] : []),
                ]}
              />
            )}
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
                      viewModel.clickBed(bed.id);
                    }}
                    onDoubleClick={(e) => {
                      if (bed.id === viewModel.selectedBedId && viewModel.addVertexAt(localPoint(e))) e.stopPropagation();
                    }}
                  >
                    <BedShapeElement bed={bed} selected={selected} overlapping={viewModel.overlappingBedIds.has(bed.id)} />
                    <PlantingLayer viewModel={viewModel} bed={bed} localPoint={localPoint} />
                    {viewModel.gridVisible && <BedGrid bed={bed} system={session.unitSystem} />}
                  </g>
                );
              })}
              {polygonPreviewShape && preview && (
                <polygon
                  data-testid="bed-draft-preview"
                  transform={`translate(${preview.position.x} ${preview.position.y})`}
                  points={polygonPreviewShape.vertices.map((v) => `${v.x},${v.y}`).join(" ")}
                  fill="#6b7f4b"
                  fillOpacity={0.35}
                  stroke="#3f4d2b"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  vectorEffect="non-scaling-stroke"
                  pointerEvents="none"
                />
              )}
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
            {viewModel.dimensionLabelsVisible && viewModel.beds.map((bed) => (
              <BedDimensionLabels
                key={bed.id}
                id={bed.id}
                placement={bed.placement}
                viewport={viewport}
                system={session.unitSystem}
                showArea={bed.id === viewModel.selectedBedId && !viewModel.pending}
                showPolygonEdges={viewModel.showsPolygonEdgeLabels(bed.id)}
              />
            ))}
            {preview && (
              <BedDimensionLabels
                id="draft"
                placement={{ shape: preview.shape, position: preview.position, rotationDeg: 0 }}
                viewport={viewport}
                system={session.unitSystem}
                showPolygonEdges
              />
            )}
            <PolygonDraftOverlay viewModel={viewModel} />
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
            {!viewModel.pending &&
              viewModel.shapeHandles.map(({ id, world }) => {
                const at = worldToScreen(world, viewport);
                const vertex = id.kind === "vertex";
                const selected = vertex && id.index === viewModel.selectedVertex;
                return (
                  <rect
                    key={handleKey(id)}
                    data-testid={`bed-handle-${handleKey(id).replace(/:/g, "-")}`}
                    x={at.x - 6}
                    y={at.y - 6}
                    width={12}
                    height={12}
                    rx={vertex || id.kind === "radius" ? 6 : 1}
                    fill={selected ? "#d9a441" : "#fff"}
                    stroke="#3f4d2b"
                    strokeWidth={2}
                    role="button"
                    aria-label={vertex ? `Corner ${id.index + 1}` : id.kind === "radius" ? "Resize radius" : "Resize bed"}
                    style={{ cursor: "pointer" }}
                    onPointerDown={(e) => viewModel.beginHandle(id, e.pointerId, e.button)}
                    onContextMenu={(e) => {
                      if (!vertex) return;
                      e.preventDefault();
                      viewModel.openVertexMenu(id.index, e.clientX, e.clientY);
                    }}
                  />
                );
              })}
            {viewModel.beds.map((bed) => {
              const labels = layoutBedLabels(bed.placement, bed.name, bed.plantings, viewport);
              return (
                <g key={bed.id} pointerEvents="none">
                  <LabelPill box={labels.name} />
                  <text
                    x={labels.name.at.x}
                    y={labels.name.at.y}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={13}
                    fill="#1f2a12"
                  >
                    {bed.name}
                  </text>
                  {bed.plantings.map((p) => {
                    const box = labels.plantings.get(p.id);
                    if (!box) return null;
                    return (
                      <g key={`planting-${p.id}`}>
                        <LabelPill box={box} />
                        <text
                          data-testid={`planting-label-${p.id}`}
                          x={box.at.x}
                          y={box.at.y}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fontSize={12}
                          fontStyle="italic"
                          fill="#2f3d1a"
                        >
                          {p.cropName}
                        </text>
                      </g>
                    );
                  })}
                </g>
              );
            })}
            <Rulers viewModel={viewModel} system={session.unitSystem} localPoint={localPoint} />
          </svg>
          {viewModel.isLoading && <LoadingSpinner variant="overlay" label="Loading garden" />}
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
        <Menu
          open={viewModel.vertexMenu !== null}
          onClose={viewModel.closeVertexMenu}
          anchorReference="anchorPosition"
          anchorPosition={viewModel.vertexMenu ? { top: viewModel.vertexMenu.y, left: viewModel.vertexMenu.x } : undefined}
        >
          <MenuItem onClick={() => viewModel.removeVertex(viewModel.vertexMenu?.index ?? null)}>Remove corner</MenuItem>
        </Menu>
        {viewModel.polygonRefusal && (
          <Alert severity="warning" data-testid="polygon-refusal">
            {viewModel.polygonRefusal}
          </Alert>
        )}
        <Typography variant="caption" color="text.secondary">
          Pick Polygon and click each corner: hold Shift to lock an edge to 0°, 45° or 90°, click the first corner or press Enter to close, Backspace removes the last corner. Pick Rectangle (drag corner to corner) or Circle (drag from the centre outward) to draw a bed; Esc cancels. Click a bed to select it, drag to move it, drag the handle to rotate (hold Shift for free rotation), and use the arrow keys to nudge. Drag the square handles to resize or reshape the selected bed; on a polygon, double-click an edge to add a corner, and select a corner then press Delete (or right-click it) to remove it. Ctrl/Cmd+Z undoes and Ctrl/Cmd+Shift+Z (or Ctrl+Y) redoes. Pick Ruler and drag anywhere to measure a distance (hold Shift for 0°, 45° or 90°); a ruler that starts near a bed edge snaps to it. Drag a ruler's end handles to resize it, its centre dot to move it, or its round handle to rotate it; rulers are temporary. Select a bed, search for a crop in its panel and use Draw rectangle or Draw polygon to mark where it grows; drag a planting area to move it. Scroll or pinch to zoom. Hold Space and drag, or middle-drag, to pan; on touch, drag with two fingers.
        </Typography>
      </Stack>
    </div>
  );
});
