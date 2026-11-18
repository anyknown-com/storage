import type { Query } from "../query";
import { columns, type ThreadRow } from "./row";

const select = `select ${columns} from thread as q
  where person_id = $1 and kind = 'question'
    and not exists (
      select 1 from thread as a
      where a.person_id = $1
        and (a.kind = 'answer' and a.body->>'target' = q.id::text
          or a.kind = 'input' and a.body->>'question' = q.id::text))
  order by seq`;

export function readOpenQuestions(query: Query, personId: string): Promise<ThreadRow[]> {
  return query<ThreadRow>(select, [personId]);
}
