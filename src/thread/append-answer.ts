import type { Store } from "../store";
import { lostSeqRace } from "./lost-seq-race";
import { openRows } from "./open-rows";
import { columns, type NewThreadRow, type ThreadRow } from "./row";
import { sealBody } from "./seal-body";

// a person marked deleting gives no new answer; lapse and talk answers of runs in flight still land
const insert = `with open as (
    select not ($3 = 'answer' and $7::jsonb->>'by' = 'person') or not exists (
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
    insert into thread (person_id, seq, id, kind, item_id, run_id, model, body)
    select $1, (select coalesce(max(seq), 0) + 1 from thread where person_id = $1), $2, $3, $4, $5,
      $6, $7::jsonb
    where not exists (select 1 from known) and not exists (select 1 from existing)
      and (select ok from open)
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
  ];

  const run = () =>
    store.query<Stored>(insert, params).catch((error: unknown) => {
      if (lostSeqRace(error)) return store.query<Stored>(insert, params);

      throw error;
    });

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
