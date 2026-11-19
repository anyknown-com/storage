import type { Query } from "../query";
import { columns } from "../thread/row";
import type { ActionRow } from "./action";

const select = `select * from (
    select distinct on (body->>'actionId') ${columns} from thread
    where person_id = $1 and kind = 'action'
    order by body->>'actionId', seq desc
  ) as a
  where body->>'state' in ('pending', 'sending', 'waiting')
  order by seq`;

export function readOpenActions(query: Query, personId: string): Promise<ActionRow[]> {
  return query<ActionRow>(select, [personId]);
}
