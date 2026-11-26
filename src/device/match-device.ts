import type { Store } from "../store";
import { columns, type StoredDevice } from "./device";
import { openDevice } from "./open-device";

const select = `select ${columns} from device
  where person_id = $1 and id = $2 and secret_hash = $3`;

export async function matchDevice(
  store: Store,
  personId: string,
  id: string,
  secretHash: string,
): Promise<StoredDevice | null> {
  const [stored] = await store.query<StoredDevice>(select, [personId, id, secretHash]);

  return stored ? openDevice(store, personId, stored) : null;
}
