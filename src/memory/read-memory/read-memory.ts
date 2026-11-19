import type { Store } from "../../store";
import { openRow } from "../../thread/open-row";
import { columns, type ThreadRow } from "../../thread/row";
import { type JsonMemory, memoryOf } from "../read-memories/memory-of";
import { memorySelect } from "../read-memories/memory-select";
import type { Memory } from "../read-memories/read-memories";
import { type StoredUse, useOf } from "./use-of";

export type MemoryUse = {
  seq: number;
  itemTitle: string | null;
  text: string;
  model: string | null;
  at: Date;
};

export type MemoryDetail = {
  memory: Memory;
  from: ThreadRow | null;
  chain: Memory[];
  usedBy: MemoryUse[];
};

const chain = `with recursive chain (id, depth) as (
    select $2::uuid, 0
    union all
    select m.replaces, c.depth + 1 from chain as c
    join memory as m on m.person_id = $1 and m.id = c.id
    where m.replaces is not null
  )
  ${memorySelect}
  join chain as c on c.id = m.id
  where m.person_id = $1 and not m.purge_pending
  order by c.depth`;

const from = `select ${columns} from thread where person_id = $1 and seq = $2`;

const usedBy = `select t.seq::int as seq, i.title as "itemTitle",
    case when t.kind = 'response' then q.body else t.body end as body,
    case when t.kind = 'response' then 'input' else 'result' end as "bodyKind",
    t.model, t.created_at as at
  from thread as t
  left join item as i on i.person_id = t.person_id and i.id = t.item_id
  left join thread as q on q.person_id = t.person_id and q.kind = 'input'
    and q.seq = (t.body->>'upTo')::bigint
  where t.person_id = $1 and t.kind in ('response', 'result') and t.body->'read'->'opened' ? $2
  order by t.seq desc
  limit 20`;

export async function readMemory(
  store: Store,
  personId: string,
  id: string,
): Promise<MemoryDetail | null> {
  const rows = await store.query<JsonMemory>(chain, [personId, id]);

  const [memory, ...older] = await Promise.all(
    rows.map((row) => memoryOf(store, personId, row, null)),
  );

  if (!memory) return null;

  const [fromRows, uses] = await Promise.all([
    memory.fromSeq === null ? [] : store.query<ThreadRow>(from, [personId, memory.fromSeq]),
    store.query<StoredUse>(usedBy, [personId, id]),
  ]);

  return {
    memory,
    from: fromRows[0] ? await openRow(store, personId, fromRows[0]) : null,
    chain: older,
    usedBy: await Promise.all(uses.map((use) => useOf(store, personId, use))),
  };
}
