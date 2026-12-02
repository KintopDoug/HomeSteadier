import { observer } from "mobx-react-lite";
import { z } from "zod";
import Alert from "@mui/material/Alert";
import CircularProgress from "@mui/material/CircularProgress";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Form, FormSubmitButton, FormTextField } from "../Form";
import { session } from "../../stores/SessionStore";
import type { FarmFormViewModel } from "../../viewModels/FarmFormViewModel";

// Lengths mirror the farms table (and the API's request validation).
const farmSchema = z.object({
  name: z.string().trim().min(1, "Farm name is required").max(255, "Use 255 characters or fewer"),
  addressLine: z.string().max(255, "Use 255 characters or fewer"),
  city: z.string().max(100, "Use 100 characters or fewer"),
  state: z.string().max(100, "Use 100 characters or fewer"),
  postalCode: z.string().max(20, "Use 20 characters or fewer"),
  country: z.string().max(100, "Use 100 characters or fewer"),
});

interface FarmFormProps {
  viewModel: FarmFormViewModel;
}

/** Create-or-edit form for a farm; the mode comes from the view model. */
export const FarmForm = observer(({ viewModel }: FarmFormProps) => {
  return (
    <div className="farm-form">
      <Form schema={farmSchema} values={viewModel.values} onSubmit={viewModel.submit}>
        <Typography variant="h4" component="h1" align="center" sx={{ mb: viewModel.isEditing ? 3 : 1 }}>
          {viewModel.isEditing ? "Edit Farm" : "Create Your Farm"}
        </Typography>
        {!viewModel.isEditing && (
          <Typography align="center" sx={{ mb: 3 }}>
            {session.farms.length === 0
              ? "You're not associated with any farms yet. Create one to get started."
              : "You'll be the admin of the new farm."}
          </Typography>
        )}

        <Stack spacing={2}>
          {viewModel.successMessage && <Alert severity="success">{viewModel.successMessage}</Alert>}
          {viewModel.errorMessage && <Alert severity="error">{viewModel.errorMessage}</Alert>}

          <FormTextField
            name="name"
            label="Farm Name"
            fullWidth
            required
            value={viewModel.name}
            onChange={viewModel.setName}
          />

          <FormTextField
            name="addressLine"
            label="Address"
            fullWidth
            value={viewModel.addressLine}
            onChange={viewModel.setAddressLine}
          />

          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <FormTextField
              name="city"
              label="City"
              fullWidth
              value={viewModel.city}
              onChange={viewModel.setCity}
            />
            <FormTextField
              name="state"
              label="State"
              fullWidth
              value={viewModel.state}
              onChange={viewModel.setState}
            />
            <FormTextField
              name="postalCode"
              label="Postal Code"
              fullWidth
              value={viewModel.postalCode}
              onChange={viewModel.setPostalCode}
            />
          </Stack>

          <FormTextField
            name="country"
            label="Country"
            fullWidth
            value={viewModel.country}
            onChange={viewModel.setCountry}
          />

          {viewModel.isGeocoding && (
            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <CircularProgress size={16} />
              <Typography variant="body2" color="text.secondary">
                Locating address...
              </Typography>
            </Stack>
          )}

          {!viewModel.isGeocoding && viewModel.geocodeError && (
            <Alert severity="warning">{viewModel.geocodeError}</Alert>
          )}

          {!viewModel.isGeocoding && viewModel.resolvedDisplayName && (
            <Alert severity="success">Located: {viewModel.resolvedDisplayName}</Alert>
          )}

          <FormSubmitButton variant="contained" fullWidth disabled={viewModel.isGeocoding}>
            {viewModel.isEditing ? "Save Changes" : "Create Farm"}
          </FormSubmitButton>
        </Stack>
      </Form>
    </div>
  );
});
