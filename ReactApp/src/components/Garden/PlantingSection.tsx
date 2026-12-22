import { useEffect, useMemo } from "react";
import { observer } from "mobx-react-lite";
import Alert from "@mui/material/Alert";
import Autocomplete from "@mui/material/Autocomplete";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import DeleteIcon from "@mui/icons-material/Delete";
import { plantingArea } from "../../garden/planting";
import { layoutPlants, plantsInArea } from "../../garden/plantLayout";
import { formatArea } from "../../garden/units";
import { CropSearchViewModel } from "../../viewModels/CropSearchViewModel";
import type { GardenBed, GardenViewModel } from "../../viewModels/GardenViewModel";

/** The "Plantings" part of the bed panel (#184): the bed's areas, a crop search, and the draw buttons. */
export const PlantingSection = observer(({ viewModel, bed }: { viewModel: GardenViewModel; bed: GardenBed }) => {
  const search = useMemo(() => new CropSearchViewModel(), []);
  useEffect(() => {
    void search.initialize();
    return search.dispose;
  }, [search]);

  const system = viewModel.unitSystem;
  const crop = viewModel.plantingCrop;
  const outside = new Set(viewModel.plantingsOutsideBed.map((p) => p.id));
  const selected = viewModel.selectedPlanting;
  const drawing = viewModel.plantingDraw;
  // The same layout the canvas draws, so the counts here match the sprites.
  const plants = layoutPlants(bed.plantings, bed.placement.shape);

  return (
    <Stack spacing={1} data-testid="planting-section">
      <Typography variant="subtitle2" component="h3">
        Plantings
      </Typography>
      {bed.plantings.length === 0 && (
        <Typography variant="caption" color="text.secondary" data-testid="planting-empty">
          No planting areas yet. Search for a crop, then draw its area inside the bed.
        </Typography>
      )}
      {bed.plantings.length > 0 && (
        <Stack spacing={0.5} data-testid="planting-list">
          {bed.plantings.map((p) => {
            const count = plantsInArea(plants, p);
            const isSelected = p.id === viewModel.selectedPlantingId;
            return (
              <Stack
                key={p.id}
                direction="row"
                spacing={0.5}
                data-testid={`planting-row-${p.id}`}
                data-selected={isSelected}
                sx={{ alignItems: "center", border: 1, borderColor: isSelected ? "primary.main" : "divider", borderRadius: 1, px: 0.5 }}
              >
                <Button
                  size="small"
                  color="inherit"
                  onClick={() => viewModel.selectPlanting(isSelected ? null : p.id)}
                  sx={{ flex: 1, justifyContent: "flex-start", textAlign: "left", textTransform: "none" }}
                >
                  <span>
                    <strong>{p.cropName}</strong>
                    <br />
                    <Typography variant="caption" color="text.secondary">
                      {formatArea(plantingArea(p.shape), system)} · {`${count} plants`}{p.spacingInches ? "" : " · no spacing set, 12 in assumed"}
                      {outside.has(p.id) ? " · outside bed" : ""}
                    </Typography>
                  </span>
                </Button>
                <IconButton
                  size="small"
                  aria-label={`Delete ${p.cropName} area`}
                  data-testid={`planting-delete-${p.id}`}
                  disabled={viewModel.isSavingPlanting}
                  onClick={() => void viewModel.deletePlanting(p.id)}
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Stack>
            );
          })}
        </Stack>
      )}
      {outside.size > 0 && (
        <Alert severity="warning" data-testid="planting-outside-warning">
          {outside.size === 1 ? "A planting area extends" : `${outside.size} planting areas extend`} outside this bed. Move or delete {outside.size === 1 ? "it" : "them"}.
        </Alert>
      )}
      <Autocomplete
        size="small"
        options={search.options}
        value={crop}
        inputValue={search.query}
        loading={search.isLoading}
        filterOptions={(options) => options}
        getOptionLabel={(o) => o.name}
        isOptionEqualToValue={(a, b) => a.id === b.id}
        onInputChange={(_, text, reason) => {
          if (reason === "input") search.setQuery(text);
          else search.showText(text);
        }}
        onChange={(_, value) => viewModel.setPlantingCrop(value)}
        renderInput={(params) => (
          <TextField
            {...params}
            label="Search crops"
            slotProps={{ ...params.slotProps, htmlInput: { ...params.slotProps.htmlInput, "data-testid": "crop-search" } }}
          />
        )}
        noOptionsText="No crops found"
      />
      {search.errorMessage && <Alert severity="error">{search.errorMessage}</Alert>}
      <Stack direction="row" spacing={1}>
        <Button
          size="small"
          variant={drawing === "rectangle" ? "contained" : "outlined"}
          disabled={!crop}
          data-testid="planting-draw-rectangle"
          onClick={() => (drawing === "rectangle" ? viewModel.cancelPlantingDraw() : viewModel.startPlantingDraw("rectangle"))}
        >
          Draw rectangle
        </Button>
        <Button
          size="small"
          variant={drawing === "polygon" ? "contained" : "outlined"}
          disabled={!crop}
          data-testid="planting-draw-polygon"
          onClick={() => (drawing === "polygon" ? viewModel.cancelPlantingDraw() : viewModel.startPlantingDraw("polygon"))}
        >
          Draw polygon
        </Button>
        <Button
          size="small"
          variant="outlined"
          disabled={!crop || viewModel.isSavingPlanting}
          data-testid="planting-fill-bed"
          onClick={() => void viewModel.fillBed()}
        >
          Fill bed
        </Button>
      </Stack>
      {!crop && (
        <Typography variant="caption" color="text.secondary">
          Pick a crop to enable Draw area.
        </Typography>
      )}
      {drawing && (
        <Typography variant="caption" color="text.secondary" data-testid="planting-draw-hint">
          {drawing === "rectangle"
            ? `Drag inside the bed to draw a ${crop?.name ?? "crop"} area. Esc cancels.`
            : `Click each corner inside the bed, then click the first corner or press Enter to close. Backspace removes a corner; Esc cancels.`}
        </Typography>
      )}
      {selected && crop && crop.id !== selected.cropTypeId && (
        <Button
          size="small"
          variant="outlined"
          data-testid="planting-change-crop"
          disabled={viewModel.isSavingPlanting}
          onClick={() => void viewModel.changeSelectedPlantingCrop(crop)}
        >
          Change selected area to {crop.name}
        </Button>
      )}
      {viewModel.plantingRefusal && (
        <Alert severity="warning" data-testid="planting-refusal">
          {viewModel.plantingRefusal}
        </Alert>
      )}
      {viewModel.plantingError && (
        <Alert severity="error" data-testid="planting-error">
          {viewModel.plantingError}
        </Alert>
      )}
    </Stack>
  );
});
