import type { Store } from "../store";
import { openRows } from "./open-rows";
import { columns, type NewThreadRow, type ThreadRow } from "./row";
import { sealBody } from "./seal-body";

// a person marked deleting gives no new input or answer; lapse and talk answers of runs in flight still land
const insert = `with open as (
    select not ($3 = 'input' or $3 = 'answer' and $7::jsonb->>'by' = 'person') or not exists (
      select 1 from person where id = $1 and deleting_at is not null) as ok
  ),
  known as (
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
    insert into thread (person_id, seq, id, kind, item_id, sub_thread_id, run_id, model, body)
    select $1, thread_next_seq($1, 1 + jsonb_array_length($8::jsonb)), $2, $3, $4,
      coalesce($10::uuid, (select sub_thread_id from thread
        where person_id = $1 and id = ($7::jsonb->>'target')::uuid)), $5, $6, $7::jsonb
    where not exists (select 1 from known) and not exists (select 1 from existing)
      and (select ok from open)
    on conflict (person_id, id) do nothing
    returning ${columns}
  ),
  extras as (
    insert into thread (person_id, seq, id, kind, item_id, sub_thread_id, run_id, model, body)
    select $1, i.seq + e.n, (e.row->>'id')::uuid, e.row->>'kind', (e.row->>'itemId')::uuid,
      coalesce((e.row->>'subThreadId')::uuid, (select sub_thread_id from thread
        where person_id = $1 and id = (e.row->'body'->>'target')::uuid)),
      (e.row->>'runId')::uuid, e.row->>'model',
      -- an answer stored with an input is answered by that input, whose seq is known only here
      case when $3 = 'input' and e.row->>'kind' = 'answer'
        then jsonb_set(e.row->'body', '{input}', to_jsonb(i.seq)) else e.row->'body' end
    from inserted as i cross join jsonb_array_elements($8::jsonb) with ordinality as e (row, n)
    returning ${columns}
  ),
  touched as (
    update sub_thread set last_seq = r.seq, updated_at = now()
    from (select "subThreadId", max(seq) as seq
      from (select "subThreadId", seq from inserted union all select "subThreadId", seq from extras) as s
      group by "subThreadId") as r
    where sub_thread.person_id = $1 and sub_thread.id = r."subThreadId"
  )
  select r.*, o.ok as open from open as o left join (
    select * from inserted
    union all select * from known
    union all select * from existing
    union all select * from extras
    union all select ${columns} from thread
    where person_id = $1 and id in (select (e->>'id')::uuid from jsonb_array_elements($8::jsonb) as e)
      and exists (select 1 from known)
  ) as r on true
  order by r.seq`;

type Stored = { [Key in keyof ThreadRow]: ThreadRow[Key] | null } & { open: boolean };

export async function appendAnswer(
  store: Store,
  row: NewThreadRow,
  extra: Omit<NewThreadRow, "personId">[],
  once: boolean,
): Promise<{ row: ThreadRow; extra: ThreadRow[] } | "deleting"> {
  const params = [
    row.personId,
    row.id,
    row.kind,
    row.itemId ?? null,
    row.runId ?? null,
    row.model ?? null,
    JSON.stringify(await sealBody(store, row.personId, row.kind, row.body)),
    JSON.stringify(
      await Promise.all(
        extra.map(async (more) => ({
          ...more,
          body: await sealBody(store, row.personId, more.kind, more.body),
        })),
      ),
    ),
    once,
    row.subThreadId ?? null,
  ];

  const run = () => store.query<Stored>(insert, params);

  const first = await run();
  const found = first[0].id === null && first[0].open ? await run() : first;

  if (found[0].id === null && !found[0].open) return "deleting";

  const [answer, ...stored] = await openRows(
    store,
    row.personId,
    found.map(({ open: _open, ...answered }) => answered as ThreadRow),
  );

  return { row: answer, extra: stored };
}
