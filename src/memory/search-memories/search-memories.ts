import type { Query } from "../../query";
import { type JsonMemory, memoryOf } from "../read-memories/memory-of";
import { memorySelect } from "../read-memories/memory-select";
import type { Memory } from "../read-memories/read-memories";

const select = `with ranked as (
    select m.id, m.created_at, h.found, h.titled from memory as m
    cross join lateral (
      select array(
        select f.name from memory_file as mf
        join file as f on f.person_id = mf.person_id and f.id = mf.file_id
          and not f.purge_pending
        where mf.person_id = m.person_id and mf.memory_id = m.id
        union all
        select l->>'name' from jsonb_array_elements(m.links) as l
      ) as names
    ) as n
    cross join lateral (
      select count(*)::int as found,
        count(*) filter (where position(lower(t.term) in lower(m.title)) > 0
          or position(lower(t.term) in lower(coalesce(m."when", ''))) > 0)::int as titled
      from unnest($2::text[]) as t(term)
      where position(lower(t.term) in lower(m.title)) > 0
        or position(lower(t.term) in lower(coalesce(m."when", ''))) > 0
        or position(lower(t.term) in lower(m.body)) > 0
        or exists (select 1 from unnest(n.names) as x(name)
          where position(lower(t.term) in lower(x.name)) > 0)
    ) as h
    where m.person_id = $1 and m.state = 'live' and not m.purge_pending and h.found > 0
      and ($3::uuid[] is null
        or exists (select 1 from unnest($3::uuid[]) as s(id) where s.id is not distinct from m.scope_id))
    order by h.found desc, h.titled desc, m.created_at desc, m.id
    limit $4
  )
  ${memorySelect(300)}
  join ranked as r on r.id = m.id
  where m.person_id = $1
  order by r.found desc, r.titled desc, r.created_at desc, m.id`;

export async function searchMemories(
  query: Query,
  personId: string,
  terms: string[],
  scopeIds: (string | null)[] | null,
  limit: number,
): Promise<Memory[]> {
  return (await query<JsonMemory>(select, [personId, terms, scopeIds, limit])).map(memoryOf);
}
