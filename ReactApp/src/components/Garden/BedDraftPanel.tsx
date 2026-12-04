import { useMemo } from "react";
import { observer } from "mobx-react-lite";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { BedDraft } from "../../garden/drawing";
import type { GardenViewModel } from "../../viewModels/GardenViewModel";
import { BedDraftFormViewModel } from "../../viewModels/BedDraftFormViewModel";

/** Shown after a drag finishes: name the bed (and tweak its size) then save or cancel. */
export const BedDraftPanel = observer(({ viewModel, draft }: { viewModel: GardenViewModel; draft: BedDraft }) => {
  const unitSystem = viewModel.unitSystem;
  const form = useMemo(() => new BedDraftFormViewModel(draft, unitSystem, viewModel.beds.map((b) => b.name)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the default is computed once, when the panel opens
    [draft, unitSystem]);
  const show = form.submitted;
  return (
    <Paper
      component="form"
      data-testid="bed-draft-panel"
      elevation={4}
      noValidate
      sx={{ position: "absolute", top: 12, right: 12, p: 2, width: 280, maxWidth: "calc(100% - 24px)" }}
      onPointerDown={(e) => e.stopPropagation()}
      onSubmit={async (e) => {
        e.preventDefault();
        const values = form.submit();
        if (values) await viewModel.saveBed(values.name, values.sunlightHours, values.width, values.length);
      }}
    >
      <Stack spacing={1.5}>
        <Typography variant="subtitle1" component="h2">
          New bed
        </Typography>
        {viewModel.saveError && <Alert severity="error">{viewModel.saveError}</Alert>}
        <TextField
          label="Name"
          size="small"
          required
          autoFocus
          value={form.name}
          onChange={(e) => form.setName(e.target.value)}
          error={show && !!form.nameError}
          helperText={show ? form.nameError : undefined}
        />
        <TextField
          label="Sunlight hours"
          size="small"
          value={form.sunlightHours}
          onChange={(e) => form.setSunlightHours(e.target.value)}
          error={show && !!form.sunlightError}
          helperText={show ? form.sunlightError : undefined}
          slotProps={{ htmlInput: { inputMode: "decimal" } }}
        />
        {form.isPolygon ? null : form.isCircle ? (
          <TextField
            label="Diameter"
            size="small"
            value={form.width}
            onChange={(e) => form.setWidth(e.target.value)}
            error={show && !!form.widthError}
            helperText={show ? form.widthError : undefined}
          />
        ) : (
          <Stack direction="row" spacing={1}>
            <TextField
              label="Width"
              size="small"
              value={form.width}
              onChange={(e) => form.setWidth(e.target.value)}
              error={show && !!form.widthError}
              helperText={show ? form.widthError : undefined}
            />
            <TextField
              label="Length"
              size="small"
              value={form.length}
              onChange={(e) => form.setLength(e.target.value)}
              error={show && !!form.lengthError}
              helperText={show ? form.lengthError : undefined}
            />
          </Stack>
        )}
        <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
          <Button onClick={viewModel.cancelDrawing} disabled={viewModel.isSaving}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={viewModel.isSaving}>
            Save
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
});
