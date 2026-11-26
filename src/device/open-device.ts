import type { Store } from "../store";
import type { StoredDevice } from "./device";

export async function openDevice(
  { vault }: Store,
  personId: string,
  stored: StoredDevice,
): Promise<StoredDevice> {
  return { ...stored, name: (await vault.open(personId, stored.name)) as string };
}
