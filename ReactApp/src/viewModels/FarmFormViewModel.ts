import { makeAutoObservable, runInAction } from "mobx";
import { FarmApi } from "../api/FarmApi";
import { getApiErrorMessage } from "../api/apiErrors";
import { geocodeAddress } from "../services/geocoding";
import { session } from "../stores/SessionStore";
import { router } from "../router";
import type { FarmResponse } from "../models/response/FarmResponse";

export interface FarmFormValues {
  name: string;
  addressLine: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

// Nominatim's public instance is rate-limited to ~1 req/sec, so geocoding waits this long after
// the last address-field edit before firing, instead of geocoding on every keystroke/blur.
const GEOCODE_DEBOUNCE_MS = 600;

/**
 * Backs the farm form in both modes: creating a farm (no farm passed) and editing an existing one.
 * When editing, the fields and the resolved location start from the farm, so saving a name-only
 * change keeps the stored coordinates; editing any address field re-geocodes as on create.
 */
export class FarmFormViewModel {
  name = "";
  addressLine = "";
  city = "";
  state = "";
  postalCode = "";
  country = "";
  errorMessage: string | null = null;
  successMessage: string | null = null;

  isGeocoding = false;
  geocodeError: string | null = null;
  resolvedLatitude: number | null = null;
  resolvedLongitude: number | null = null;
  resolvedDisplayName: string | null = null;

  private geocodeDebounceHandle: ReturnType<typeof setTimeout> | null = null;
  // Guards against an earlier, slower geocode request overwriting the result of a later one.
  private geocodeRequestId = 0;

  private readonly farmId: number | null;

  constructor(farm?: FarmResponse) {
    this.farmId = farm?.id !== undefined ? Number(farm.id) : null;
    if (farm) {
      this.name = farm.name ?? "";
      this.addressLine = farm.addressLine ?? "";
      this.city = farm.city ?? "";
      this.state = farm.state ?? "";
      this.postalCode = farm.postalCode ?? "";
      this.country = farm.country ?? "";
      if (farm.latitude !== undefined && farm.longitude !== undefined) {
        this.resolvedLatitude = Number(farm.latitude);
        this.resolvedLongitude = Number(farm.longitude);
      }
    }
    makeAutoObservable(this, {}, { autoBind: true });
  }

  get isEditing(): boolean {
    return this.farmId !== null;
  }

  get values(): FarmFormValues {
    return {
      name: this.name,
      addressLine: this.addressLine,
      city: this.city,
      state: this.state,
      postalCode: this.postalCode,
      country: this.country,
    };
  }

  private get addressQuery(): string {
    return [this.addressLine, this.city, this.state, this.postalCode, this.country]
      .filter((part) => part.trim().length > 0)
      .join(", ");
  }

  private clearResolvedLocation() {
    this.resolvedLatitude = null;
    this.resolvedLongitude = null;
    this.resolvedDisplayName = null;
    this.geocodeError = null;
  }

  setName(value: string) {
    this.name = value;
  }

  setAddressLine(value: string) {
    this.addressLine = value;
    this.onAddressFieldChanged();
  }

  setCity(value: string) {
    this.city = value;
    this.onAddressFieldChanged();
  }

  setState(value: string) {
    this.state = value;
    this.onAddressFieldChanged();
  }

  setPostalCode(value: string) {
    this.postalCode = value;
    this.onAddressFieldChanged();
  }

  setCountry(value: string) {
    this.country = value;
    this.onAddressFieldChanged();
  }

  setErrorMessage(message: string | null) {
    this.errorMessage = message;
  }

  setSuccessMessage(message: string | null) {
    this.successMessage = message;
  }

  private onAddressFieldChanged() {
    this.clearResolvedLocation();

    if (this.geocodeDebounceHandle) {
      clearTimeout(this.geocodeDebounceHandle);
    }

    const query = this.addressQuery;
    if (!query) {
      this.isGeocoding = false;
      return;
    }

    this.isGeocoding = true;
    this.geocodeDebounceHandle = setTimeout(() => {
      void this.runGeocode(query);
    }, GEOCODE_DEBOUNCE_MS);
  }

  private async runGeocode(query: string) {
    const requestId = ++this.geocodeRequestId;

    try {
      const result = await geocodeAddress(query);
      if (requestId !== this.geocodeRequestId) {
        return; // A newer edit superseded this request.
      }

      runInAction(() => {
        if (!result) {
          this.geocodeError = "Couldn't find that address. Try adding more detail (city, state, postal code).";
          return;
        }

        this.resolvedLatitude = result.latitude;
        this.resolvedLongitude = result.longitude;
        this.resolvedDisplayName = result.displayName;
      });
    } catch {
      if (requestId === this.geocodeRequestId) {
        runInAction(() => {
          this.geocodeError = "Unable to look up that address right now. Please try again.";
        });
      }
    } finally {
      if (requestId === this.geocodeRequestId) {
        runInAction(() => {
          this.isGeocoding = false;
        });
      }
    }
  }

  async submit(values: FarmFormValues) {
    this.setErrorMessage(null);
    this.setSuccessMessage(null);

    if (this.resolvedLatitude === null || this.resolvedLongitude === null) {
      this.setErrorMessage(
        `Please enter an address that resolves to a location before ${this.isEditing ? "saving" : "creating the farm"}.`,
      );
      return;
    }

    const request = {
      name: values.name,
      addressLine: values.addressLine || undefined,
      city: values.city || undefined,
      state: values.state || undefined,
      postalCode: values.postalCode || undefined,
      country: values.country || undefined,
      latitude: this.resolvedLatitude,
      longitude: this.resolvedLongitude,
    };

    if (this.farmId !== null) {
      await this.update(this.farmId, request);
      return;
    }

    try {
      const farm = await FarmApi.createAsync(request);
      session.setFarms([...session.farms, farm]);
      session.setActiveFarm(farm);
      // Leave the create page (also reached from the user menu) for the new farm's home.
      await router.navigate({ to: "/home" });
    } catch (error) {
      this.setErrorMessage(getApiErrorMessage(error, "Unable to create farm. Please try again."));
    }
  }

  private async update(farmId: number, request: Parameters<typeof FarmApi.updateAsync>[1]) {
    try {
      const farm = await FarmApi.updateAsync(farmId, request);
      // Swap the farm in place so the header, farm switcher and picker show the new details
      // without a reload.
      session.setFarms(session.farms.map((f) => (Number(f.id) === farmId ? farm : f)));
      if (Number(session.activeFarm?.id) === farmId) {
        session.setActiveFarm(farm);
      }
      this.setSuccessMessage("Farm details saved.");
    } catch (error) {
      this.setErrorMessage(getApiErrorMessage(error, "Unable to update farm. Please try again."));
    }
  }
}
