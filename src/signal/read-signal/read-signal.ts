import type { Query } from "../../query";
import { columns, type StoredSignal } from "../signal";

const select = `select ${columns} from signal
  where person_id = $1 and id = $2::uuid and not purge_pending`;

export async function readSignal(
  query: Query,
  personId: string,
  signalId: string,
): Promise<StoredSignal | null> {
  const [signal] = await query<StoredSignal>(select, [personId, signalId]);

  return signal ?? null;
}
