import type { Store } from "../../store";
import { openSignal } from "../sealed";
import { columns, type StoredSignal } from "../signal";

const select = `select ${columns} from signal
  where person_id = $1 and id = $2::uuid and not purge_pending`;

export async function readSignal(
  store: Store,
  personId: string,
  signalId: string,
): Promise<StoredSignal | null> {
  const [signal] = await store.query<StoredSignal>(select, [personId, signalId]);

  return signal ? openSignal(store, personId, signal) : null;
}
