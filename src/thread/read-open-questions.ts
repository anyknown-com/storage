import type { Store } from "../store";
import { openRows } from "./open-rows";
import { columns, type ThreadRow } from "./row";

const select = `select ${columns} from thread as q
  where person_id = $1 and kind = 'question'
    and not exists (
      select 1 from thread as a
      where a.person_id = $1 and a.kind = 'answer' and a.body->>'target' = q.id::text)
    and not exists (
      select 1 from thread as a
      where a.person_id = $1 and a.kind = 'input' and a.body->>'question' = q.id::text)
  order by seq`;

export async function readOpenQuestions(store: Store, personId: string): Promise<ThreadRow[]> {
  const rows = await store.query<ThreadRow>(select, [personId]);

  return openRows(store, personId, rows);
}
