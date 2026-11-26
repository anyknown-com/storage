import type { Store } from "../store";
import { columns, type StoredDevice } from "./device";
import { openDevice } from "./open-device";

const select = `select ${columns} from device where person_id = $1 order by created_at, id`;

export async function readDevices(store: Store, personId: string): Promise<StoredDevice[]> {
  const stored = await store.query<StoredDevice>(select, [personId]);

  return Promise.all(stored.map((device) => openDevice(store, personId, device)));
}
