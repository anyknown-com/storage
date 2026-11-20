import type { Store } from "../store";
import { chunkedColumns } from "../thread/chunked-body";
import type { ThreadRow } from "../thread/row";
import { openRows } from "../thread/open-rows";

const select = `select * from (
    select ${chunkedColumns} from thread
    where person_id = $1
      and ($3::bigint is null or seq < $3)
      and (item_id = $2 or kind = 'input' and seq in (
        select (body->>'input')::bigint from thread
        where person_id = $1 and item_id = $2 and kind in ('outline', 'assign', 'answer')))
    order by seq desc limit $4
  ) item_rows order by seq`;

export async function readItemRows(
  store: Store,
  personId: string,
  itemId: string,
  before?: number,
  limit = 100,
): Promise<ThreadRow[]> {
  const rows = await store.query<ThreadRow>(select, [personId, itemId, before ?? null, limit]);

  return openRows(store, personId, rows);
}
