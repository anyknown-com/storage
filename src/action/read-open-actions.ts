import type { Store } from "../store";
import { openRows } from "../thread/open-rows";
import { columns } from "../thread/row";
import type { ActionRow } from "./action";

const select = `select * from (
    select distinct on (body->>'actionId') ${columns} from thread
    where person_id = $1 and kind = 'action'
    order by body->>'actionId', seq desc
  ) as a
  where body->>'state' in ('pending', 'sending', 'waiting')
  order by seq`;

export async function readOpenActions(store: Store, personId: string): Promise<ActionRow[]> {
  const rows = await store.query<ActionRow>(select, [personId]);

  return openRows(store, personId, rows);
}
