import type { Query } from "../query";
import { lostSeqRace } from "./lost-seq-race";
import { columns, type NewThreadRow, type ThreadRow } from "./row";

const insert = `with known as (
    select ${columns} from thread where person_id = $1 and id = $2
  ),
  existing as (
    select ${columns} from thread
    where person_id = $1 and $9::boolean and not exists (select 1 from known)
      and (kind = 'answer' and body->>'target' = $7::jsonb->>'target'
        or kind = 'input' and body->>'question' = $7::jsonb->>'target')
    order by seq desc limit 1
  ),
  inserted as (
    insert into thread (person_id, seq, id, kind, item_id, run_id, model, body)
    select $1, (select coalesce(max(seq), 0) + 1 from thread where person_id = $1), $2, $3, $4, $5,
      $6, $7::jsonb
    where not exists (select 1 from known) and not exists (select 1 from existing)
    on conflict (person_id, id) do nothing
    returning ${columns}
  ),
  extras as (
    insert into thread (person_id, seq, id, kind, item_id, run_id, model, body)
    select $1, i.seq + e.n, (e.row->>'id')::uuid, e.row->>'kind', (e.row->>'itemId')::uuid,
      (e.row->>'runId')::uuid, e.row->>'model', e.row->'body'
    from inserted as i cross join jsonb_array_elements($8::jsonb) with ordinality as e (row, n)
    returning ${columns}
  )
  select * from inserted
  union all select * from known
  union all select * from existing
  union all select * from extras
  union all select ${columns} from thread
  where person_id = $1 and id in (select (e->>'id')::uuid from jsonb_array_elements($8::jsonb) as e)
    and exists (select 1 from known)
  order by seq`;

export async function appendAnswer(
  query: Query,
  row: NewThreadRow,
  extra: Omit<NewThreadRow, "personId">[],
  once: boolean,
): Promise<{ row: ThreadRow; extra: ThreadRow[] }> {
  const params = [
    row.personId,
    row.id,
    row.kind,
    row.itemId ?? null,
    row.runId ?? null,
    row.model ?? null,
    JSON.stringify(row.body),
    JSON.stringify(extra),
    once,
  ];

  const run = () =>
    query<ThreadRow>(insert, params).catch((error: unknown) => {
      if (lostSeqRace(error)) return query<ThreadRow>(insert, params);

      throw error;
    });

  const first = await run();
  const [answer, ...stored] = first.length > 0 ? first : await run();

  return { row: answer, extra: stored };
}
