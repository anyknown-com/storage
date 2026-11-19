import type { Store } from "../store";
import { openRows } from "./open-rows";
import { columns, type ThreadRow } from "./row";

const select = `with answers as (
    select seq, kind, body, created_at, coalesce(body->>'question', body->>'target') as target
    from thread
    where person_id = $1
      and (kind = 'input' and body->>'question' is not null
        or kind = 'answer' and body->>'to' = 'question')
  ),
  questions as (
    select q.seq, q.id::text as id from thread as q
    where q.person_id = $1 and q.kind = 'question'
      and (not exists (select 1 from answers as a where a.target = q.id::text)
        or exists (select 1 from answers as a where a.target = q.id::text and a.created_at >= $2))
  ),
  picked as (
    select a.seq, a.kind, a.body from answers as a join questions as q on a.target = q.id
  ),
  inputs as (
    select seq from picked where kind = 'input'
    union
    select (body->>'input')::bigint from picked where kind = 'answer' and body->>'input' is not null
  ),
  responses as (
    select r.seq from inputs as i cross join lateral (
      select seq from thread
      where person_id = $1 and kind = 'response' and seq > i.seq
        and coalesce((body->>'upTo')::bigint, seq) >= i.seq
      order by seq limit 1
    ) as r
  ),
  stuck as (
    select distinct on (r.item_id) r.seq from thread as r
    where r.person_id = $1 and r.kind = 'result' and (r.body->>'stuck')::boolean
      and not exists (
        select 1 from thread as t
        where t.person_id = $1 and t.seq > r.seq
          and (t.item_id = r.item_id and t.kind in ('input', 'assign', 'answer')
            or t.kind = 'answer' and t.body->>'target' = r.id::text))
    order by r.item_id, r.seq desc
  )
  select ${columns} from thread
  where person_id = $1 and seq in (
    select seq from questions
    union select seq from picked
    union select seq from inputs
    union select seq from responses
    union select seq from stuck)
  order by seq`;

export async function readQuestions(
  store: Store,
  personId: string,
  answeredSince: Date,
): Promise<ThreadRow[]> {
  const rows = await store.query<ThreadRow>(select, [personId, answeredSince]);

  return openRows(store, personId, rows);
}
