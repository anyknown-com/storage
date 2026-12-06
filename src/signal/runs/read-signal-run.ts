import type { Store } from "../../store";
import { openSignalRun } from "./open-signal-run";
import { columns, type StoredSignalRun } from "./signal-run";

const select = `select ${columns} from signal_runs where person_id = $1 and id = $2::uuid`;

export async function readSignalRun(
  store: Store,
  personId: string,
  id: string,
): Promise<StoredSignalRun | null> {
  const [stored] = await store.query<StoredSignalRun>(select, [personId, id]);

  return stored ? openSignalRun(store, personId, stored) : null;
}
