import { useMemo } from "react";
import { observer } from "mobx-react-lite";
import Alert from "@mui/material/Alert";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { FarmForm } from "../components/Farm/FarmForm";
import { FarmFormViewModel } from "../viewModels/FarmFormViewModel";
import { session } from "../stores/SessionStore";

export const EditFarm = observer(() => {
  // Keyed on the farm id, not the object: saving replaces session.activeFarm with the updated
  // farm, and rebuilding the view model then would drop the "saved" message. Switching farms
  // (header farm switcher) changes the id and does rebuild it.
  const activeFarmId = session.activeFarm?.id;
  const viewModel = useMemo(
    () => new FarmFormViewModel(session.farms.find((farm) => farm.id === activeFarmId)),
    [activeFarmId],
  );

  if (session.activeFarm?.roleName !== "Admin") {
    return (
      <div className="edit-farm-page">
        <Stack spacing={2} sx={{ maxWidth: 400, mx: "auto" }}>
          <Typography variant="h4" component="h1" align="center">
            Edit Farm
          </Typography>
          <Alert severity="error">Only a farm admin can edit the farm.</Alert>
        </Stack>
      </div>
    );
  }

  return (
    <div className="edit-farm-page">
      <FarmForm viewModel={viewModel} />
    </div>
  );
});
