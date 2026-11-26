import type { Store } from "../store";
import { columns, type StoredDevice } from "./device";
import { openDevice } from "./open-device";

const update = `update device set name = $3 where person_id = $1 and id = $2
  returning ${columns}`;

export async function renameDevice(
  store: Store,
  personId: string,
  id: string,
  name: string,
): Promise<StoredDevice | null> {
  const sealed = await store.vault.seal(personId, name);
  const [stored] = await store.query<StoredDevice>(update, [personId, id, sealed]);

  return stored ? openDevice(store, personId, stored) : null;
}
