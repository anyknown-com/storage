import type { Store } from "../store";
import { columns, type StoredDevice } from "./device";
import { openDevice } from "./open-device";

const select = `select ${columns} from device where person_id = $1 and id = $2`;

export async function readDevice(
  store: Store,
  personId: string,
  id: string,
): Promise<StoredDevice | null> {
  const [stored] = await store.query<StoredDevice>(select, [personId, id]);

  return stored ? openDevice(store, personId, stored) : null;
}
