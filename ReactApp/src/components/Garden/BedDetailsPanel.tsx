import { observer } from "mobx-react-lite";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { polygonEdgeLengths } from "../../garden/gardenGeometry";
import { formatLength, parseLength, type UnitSystem } from "../../garden/units";
import { BedField } from "./BedField";
import { PlantingSection } from "./PlantingSection";
import type { BedShape } from "../../garden/gardenGeometry";
import type { GardenBed, GardenViewModel } from "../../viewModels/GardenViewModel";

const describeShape = (shape: BedShape, system: UnitSystem): { shape: string; dimensions: string } => {
  switch (shape.kind) {
    case "rectangle":
      return {
        shape: "Rectangle",
        dimensions: `${formatLength(shape.width, system)} × ${formatLength(shape.length, system)}`,
      };
    case "circle":
      return { shape: "Circle", dimensions: `${formatLength(shape.radius * 2, system)} diameter` };
    case "polygon":
      // Polygons list each side in their own block instead of a single dimensions line.
      return { shape: "Polygon", dimensions: "" };
  }
};

const LENGTH_HINT = "Enter a length such as 4' 6\" or 1.35 m.";

const num = (text: string) => (text.trim() === "" ? NaN : Number(text.replace(",", ".")));

const round = (n: number, places = 2) => String(Math.round(n * 10 ** places) / 10 ** places);

const STATUS_TEXT = { saving: "Saving…", saved: "Saved", error: "Error" } as const;

/** Details of the selected bed, its save state, and an overlap warning. */
export const BedDetailsPanel = observer(({ viewModel, bed }: { viewModel: GardenViewModel; bed: GardenBed }) => {
  const system = viewModel.unitSystem;
  const { shape, position, rotationDeg } = bed.placement;
  const summary = describeShape(shape, system);
  const length = (text: string, apply: (metres: number) => string | null) => {
    const metres = parseLength(text, system);
    return metres === null ? LENGTH_HINT : apply(metres);
  };
  const coordinate = (text: string) => {
    // Positions may be negative, which parseLength does not accept: take the sign off first.
    const negative = text.trim().startsWith("-");
    const metres = parseLength(negative ? text.trim().slice(1) : text, system);
    return metres === null ? null : negative ? -metres : metres;
  };
  const place = (axis: "x" | "y", text: string) => {
    const v = coordinate(text);
    if (v === null) return LENGTH_HINT;
    return viewModel.setBedPosition(axis === "x" ? v : position.x, axis === "y" ? v : position.y);
  };
  const overlaps = viewModel.selectedOverlaps;
  const status = viewModel.bedSaveStatus;
  return (
    <Paper
      data-testid="bed-details-panel"
      elevation={4}
      sx={{ position: "absolute", top: 12, right: 12, p: 2, width: 260, maxWidth: "calc(100% - 24px)", maxHeight: "calc(100% - 24px)", overflowY: "auto" }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <Stack spacing={1}>
        <Typography variant="subtitle1" component="h2">
          {bed.name}
        </Typography>
        <Typography variant="body2">Shape: {summary.shape}</Typography>
        {shape.kind !== "polygon" && <Typography variant="body2">Dimensions: {summary.dimensions}</Typography>}
        <Typography variant="body2">Sunlight: {bed.sunlightHours} hours</Typography>
        <Typography variant="body2">Rotation: {Math.round(rotationDeg * 10) / 10}°</Typography>
        <BedField label="Name" value={bed.name} onCommit={(t) => viewModel.setBedName(t)} />
        <BedField
          label="Sunlight hours"
          inputMode="decimal"
          value={String(bed.sunlightHours)}
          onCommit={(t) => viewModel.setBedSunlight(num(t))}
        />
        {shape.kind === "rectangle" && (
          <Stack direction="row" spacing={1}>
            <BedField
              label="Width"
              value={formatLength(shape.width, system)}
              onCommit={(t) => length(t, (m) => viewModel.setRectangleSize(m, shape.length))}
            />
            <BedField
              label="Length"
              value={formatLength(shape.length, system)}
              onCommit={(t) => length(t, (m) => viewModel.setRectangleSize(shape.width, m))}
            />
          </Stack>
        )}
        {shape.kind === "circle" && (
          <BedField
            label="Radius"
            value={formatLength(shape.radius, system)}
            onCommit={(t) => length(t, (m) => viewModel.setCircleRadius(m))}
          />
        )}
        {shape.kind === "polygon" && (
          <Stack spacing={0} data-testid="bed-polygon-sides">
            {polygonEdgeLengths(shape.vertices).map((m, i) => (
              <Typography key={i} variant="body2" data-testid={`bed-polygon-side-${i}`}>
                Side {i + 1}: {formatLength(m, system)}
              </Typography>
            ))}
          </Stack>
        )}
        {shape.kind === "polygon" && (
          <Typography variant="caption" color="text.secondary">
            Drag a corner to move it; double-click an edge to add one; select a corner and press Delete to remove it.
          </Typography>
        )}
        <Stack direction="row" spacing={1}>
          <BedField label="Position X" value={formatLength(position.x, system)} onCommit={(t) => place("x", t)} />
          <BedField label="Position Y" value={formatLength(position.y, system)} onCommit={(t) => place("y", t)} />
        </Stack>
        <BedField
          label="Rotation (°)"
          inputMode="decimal"
          value={round(rotationDeg, 1)}
          onCommit={(t) => viewModel.setBedRotation(num(t))}
        />
        {viewModel.editRefusal && (
          <Alert severity="warning" data-testid="bed-edit-refusal">
            {viewModel.editRefusal}
          </Alert>
        )}
        {overlaps.length > 0 && (
          <Alert severity="warning" data-testid="bed-overlap-warning">
            Overlaps {overlaps.map((o) => o.name).join(", ")}.
          </Alert>
        )}
        {status !== "idle" && (
          <Typography
            variant="caption"
            role="status"
            data-testid="bed-save-status"
            data-status={status}
            color={status === "error" ? "error" : "text.secondary"}
          >
            {STATUS_TEXT[status]}
          </Typography>
        )}
        {viewModel.bedSaveError && <Alert severity="error">{viewModel.bedSaveError}</Alert>}
        <PlantingSection viewModel={viewModel} bed={bed} />
        <Button color="error" variant="outlined" size="small" onClick={viewModel.requestDelete}>
          Delete bed
        </Button>
      </Stack>
      <Dialog open={viewModel.confirmingDelete} onClose={viewModel.cancelDelete} data-testid="bed-delete-dialog">
        <DialogTitle>Delete {bed.name}?</DialogTitle>
        <DialogContent>
          <DialogContentText>This removes the bed and its crops from the garden. Undo can bring the bed back, but not its crop links.</DialogContentText>
          {viewModel.deleteError && <Alert severity="error">{viewModel.deleteError}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={viewModel.cancelDelete} disabled={viewModel.isDeleting}>
            Cancel
          </Button>
          <Button color="error" variant="contained" onClick={() => void viewModel.confirmDelete()} disabled={viewModel.isDeleting}>
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
});
