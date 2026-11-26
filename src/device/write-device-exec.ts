import type { Store } from "../store";
import { columns, type StoredDevice } from "./device";
import { openDevice } from "./open-device";

const update = `update device set exec = $3 where person_id = $1 and id = $2
  returning ${columns}`;

export async function writeDeviceExec(
  store: Store,
  personId: string,
  id: string,
  exec: boolean,
): Promise<StoredDevice | null> {
  const [stored] = await store.query<StoredDevice>(update, [personId, id, exec]);

  return stored ? openDevice(store, personId, stored) : null;
}
