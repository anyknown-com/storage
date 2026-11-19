import type { Store } from "../../store";
import { openRows } from "../../thread/open-rows";
import { columns, type ThreadRow } from "../../thread/row";

const select = `select ${columns} from thread
  where person_id = $1 and seq > $2 and kind in ('input', 'response', 'result')
  order by seq limit $3`;

export async function readSearchTexts(
  store: Store,
  personId: string,
  afterSeq: number,
  limit: number,
): Promise<ThreadRow[]> {
  const rows = await store.query<ThreadRow>(select, [personId, afterSeq, limit]);

  return openRows(store, personId, rows);
}
