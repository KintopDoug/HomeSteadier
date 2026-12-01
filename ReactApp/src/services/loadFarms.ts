import { FarmApi } from "../api/FarmApi";
import { session } from "../stores/SessionStore";

/**
 * Fetches the signed-in user's farms into the session and picks the active farm: the only
 * farm, the current one if still a member (refreshed), or the remembered one when there are
 * several. An active farm the user no longer belongs to is cleared. Lives in services/,
 * not SessionStore, because the store must not import API clients (httpClient imports the store — import cycle).
 * Shared by the session restore in routes/__root.tsx and HomeViewModel so the active farm
 * (and its role, which gates the invite page and header) is correct on any page after a
 * hard refresh, not only Home.
 */
export async function loadFarms(): Promise<void> {
  const farms = await FarmApi.getAllAsync();
  session.setFarms(farms);

  const currentId = session.activeFarm?.id;
  const currentFarm = currentId === undefined ? undefined : farms.find((farm) => String(farm.id) === String(currentId));

  if (farms.length === 1) {
    session.setActiveFarm(farms[0]);
  } else if (currentFarm) {
    // Still a member: take the fresh copy so a changed role (e.g. self-demotion) is reflected.
    session.setActiveFarm(currentFarm);
  } else {
    // The previously active farm is gone (e.g. the user removed themselves from it).
    const rememberedId = session.getRememberedFarmId();
    if (session.activeFarm) {
      session.clearActiveFarm();
    }
    const rememberedFarm = farms.find((farm) => String(farm.id) === rememberedId);
    if (rememberedFarm) {
      session.setActiveFarm(rememberedFarm);
    }
  }
}
