import type { Store } from "../store";
import { openSubThread } from "./open-sub-thread";
import { columns, type StoredSubThread } from "./sub-thread";

const select = `select ${columns} from sub_thread where person_id = $1 and id = $2`;

export async function readSubThread(
  store: Store,
  personId: string,
  id: string,
): Promise<StoredSubThread | null> {
  const [stored] = await store.query<StoredSubThread>(select, [personId, id]);

  return stored ? openSubThread(store, personId, stored) : null;
}
