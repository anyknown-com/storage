import type { Store } from "../../store";
import { openRows } from "../../thread/open-rows";
import { columns, type ThreadRow } from "../../thread/row";

const select = `select ${columns} from thread
  where person_id = $1 and kind = 'report' and body->>'signalId' = $2::text
    and ($4::bigint is null or seq < $4::bigint)
  order by seq desc limit $3`;

export async function readSignalReports(
  store: Store,
  personId: string,
  signalId: string,
  limit: number,
  before: number | null = null,
): Promise<ThreadRow[]> {
  const rows = await store.query<ThreadRow>(select, [personId, signalId, limit, before]);

  return openRows(store, personId, rows);
}
