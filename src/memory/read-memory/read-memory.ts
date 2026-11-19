import type { Query } from "../../query";
import { columns, type ThreadRow } from "../../thread/row";
import { type JsonMemory, memoryOf } from "../read-memories/memory-of";
import { memorySelect } from "../read-memories/memory-select";
import type { Memory } from "../read-memories/read-memories";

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
  ${memorySelect(null)}
  join chain as c on c.id = m.id
  where m.person_id = $1 and not m.purge_pending
  order by c.depth`;

const from = `select ${columns} from thread where person_id = $1 and seq = $2`;

const usedBy = `select t.seq::int as seq, i.title as "itemTitle",
    coalesce(case when t.kind = 'response' then q.body->>'text' else t.body->>'text' end, '') as text,
    t.model, t.created_at as at
  from thread as t
  left join item as i on i.person_id = t.person_id and i.id = t.item_id
  left join thread as q on q.person_id = t.person_id and q.kind = 'input'
    and q.seq = (t.body->>'upTo')::bigint
  where t.person_id = $1 and t.kind in ('response', 'result') and t.body->'read'->'opened' ? $2
  order by t.seq desc
  limit 20`;

export async function readMemory(
  query: Query,
  personId: string,
  id: string,
): Promise<MemoryDetail | null> {
  const [memory, ...older] = (await query<JsonMemory>(chain, [personId, id])).map(memoryOf);

  if (!memory) return null;

  const [rows, uses] = await Promise.all([
    memory.fromSeq === null ? [] : query<ThreadRow>(from, [personId, memory.fromSeq]),
    query<MemoryUse>(usedBy, [personId, id]),
  ]);

  return { memory, from: rows[0] ?? null, chain: older, usedBy: uses };
}
