import type { Store } from "../store";
import { openSubThread } from "./open-sub-thread";
import { columns, type StoredSubThread, type SubThreadState } from "./sub-thread";

const select = `select ${columns} from sub_thread
  where person_id = $1 and ($2::text is null or state = $2)
  order by updated_at desc, id`;

export async function readSubThreads(
  store: Store,
  personId: string,
  state?: SubThreadState,
): Promise<StoredSubThread[]> {
  const stored = await store.query<StoredSubThread>(select, [personId, state ?? null]);

  return Promise.all(stored.map((subThread) => openSubThread(store, personId, subThread)));
}
