import type { Store } from "../store";
import { openSetting } from "./open-setting";
import type { StoredSetting } from "./setting";

const select = `select version, value from setting where person_id = $1 and name = $2`;

export async function readSetting(
  store: Store,
  personId: string,
  name: string,
): Promise<StoredSetting | undefined> {
  const [stored] = await store.query<StoredSetting>(select, [personId, name]);

  return stored ? openSetting(store, personId, stored) : undefined;
}
