import type { Query } from "../query";
import { columns, type ThreadRow } from "../thread/row";

const select = `select * from (
    select ${columns} from thread
    where person_id = $1
      and ($3::bigint is null or seq < $3)
      and (item_id = $2 or kind = 'input' and seq in (
        select (body->>'input')::bigint from thread
        where person_id = $1 and item_id = $2 and kind in ('outline', 'assign', 'answer')))
    order by seq desc limit $4
  ) item_rows order by seq`;

export function readItemRows(
  query: Query,
  personId: string,
  itemId: string,
  before?: number,
  limit = 100,
): Promise<ThreadRow[]> {
  return query<ThreadRow>(select, [personId, itemId, before ?? null, limit]);
}
