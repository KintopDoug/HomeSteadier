import { observer } from "mobx-react-lite";
import Alert from "@mui/material/Alert";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { BedShape } from "../../garden/gardenGeometry";
import { formatLength, type UnitSystem } from "../../garden/units";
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
      return { shape: "Polygon", dimensions: `${shape.vertices.length} corners` };
  }
};

const STATUS_TEXT = { saving: "Saving…", saved: "Saved", error: "Error" } as const;

/** Details of the selected bed, its save state, and an overlap warning. */
export const BedDetailsPanel = observer(({ viewModel, bed }: { viewModel: GardenViewModel; bed: GardenBed }) => {
  const { shape, dimensions } = describeShape(bed.placement.shape, viewModel.unitSystem);
  const overlaps = viewModel.selectedOverlaps;
  const status = viewModel.bedSaveStatus;
  return (
    <Paper
      data-testid="bed-details-panel"
      elevation={4}
      sx={{ position: "absolute", top: 12, right: 12, p: 2, width: 260, maxWidth: "calc(100% - 24px)" }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <Stack spacing={1}>
        <Typography variant="subtitle1" component="h2">
          {bed.name}
        </Typography>
        <Typography variant="body2">Shape: {shape}</Typography>
        <Typography variant="body2">Dimensions: {dimensions}</Typography>
        <Typography variant="body2">Sunlight: {bed.sunlightHours} hours</Typography>
        <Typography variant="body2">Rotation: {Math.round(bed.placement.rotationDeg * 10) / 10}°</Typography>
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
      </Stack>
    </Paper>
  );
});
