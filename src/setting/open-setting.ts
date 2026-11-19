import type { Store } from "../store";
import type { StoredSetting } from "./setting";

export const openSetting = async (
  { vault }: Store,
  personId: string,
  { version, value }: StoredSetting,
): Promise<StoredSetting> => ({
  version,
  value: value === null ? null : await vault.open(personId, value as string),
});
