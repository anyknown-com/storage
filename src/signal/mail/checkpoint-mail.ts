import type { Store } from "../../store";
import { lostSeqRace } from "../../thread/lost-seq-race";
import { openRows } from "../../thread/open-rows";
import { columns as rowColumns, type ThreadRow } from "../../thread/row";
import { sealBody } from "../../thread/seal-body";
import { next } from "../apply-signal/with-replay";
import { json, rowOf, type JsonRow } from "../fire/json";
import type { FireRow, SignalKey } from "../fire/fire-signal";
import { openSignal } from "../sealed";
import { columns, type SignalCursor, type StoredSignal } from "../signal";

export type Checkpoint = { fires: ThreadRow[]; signal: StoredSignal };

type Written = StoredSignal & { fires: JsonRow[] };

// a poll that read from a cursor someone already moved stores nothing; the next poll reads again
const statement = `with target as (
    select id from signal
    where person_id = $1 and id = $2::uuid and kind = 'mail' and state = 'on'
      and not purge_pending
      and cursor is not distinct from $4::jsonb
  ),
  fires as (
    select distinct on (e.value->>'id') (e.value->>'id')::uuid as id, e.n,
      (e.value->'body') || jsonb_build_object('signalId', t.id) as body
    from target as t cross join jsonb_array_elements($3::jsonb) with ordinality as e(value, n)
    where not exists (select 1 from thread
      where person_id = $1 and id = (e.value->>'id')::uuid)
    order by e.value->>'id', e.n
  ),
  inserted as (
    insert into thread (person_id, seq, id, kind, body)
    select $1, ${next} + row_number() over (order by n) - 1, id, 'fire', body from fires
    on conflict (person_id, id) do nothing
    returning ${rowColumns}
  ),
  updated as (
    update signal set cursor = $5::jsonb, next_at = $6::timestamptz
    where person_id = $1 and id in (select id from target)
    returning ${columns}
  )
  select u.*, (select coalesce(jsonb_agg(to_jsonb(i) order by i.seq), '[]'::jsonb)
    from inserted as i) as fires
  from updated as u`;

export async function checkpointMail(
  store: Store,
  rows: FireRow[],
  signal: SignalKey,
  base: SignalCursor | null,
  cursor: SignalCursor,
  nextAt: Date | null,
): Promise<Checkpoint | null> {
  const { personId } = signal;

  const sealed = await Promise.all(
    rows.map(async ({ id, body }) => ({ id, body: await sealBody(store, personId, "fire", body) })),
  );

  const params = [personId, signal.id, json(sealed), json(base), json(cursor), nextAt];

  const [written] = await store.query<Written>(statement, params).catch((error: unknown) => {
    if (lostSeqRace(error)) return store.query<Written>(statement, params);

    throw error;
  });

  if (!written) return null;

  const { fires, ...stored } = written;

  return {
    fires: await openRows(store, personId, fires.map(rowOf)),
    signal: await openSignal(store, personId, stored),
  };
}
