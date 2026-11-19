import { columns as rowColumns } from "../../thread/row";
import { columns } from "../memory";
import { memoryBody } from "./memory-body";
import { withReplay } from "./with-replay";

export const detachStatement = withReplay(
  `target as (
    select id, links from memory
    where person_id = $1 and id = $6 and state = 'live' and not purge_pending
      and not exists (select 1 from known)
  ),
  file_gone as (
    delete from memory_file as m using target as t
    where m.person_id = $1 and m.memory_id = t.id and m.file_id::text = $7::text
    returning m.file_id, m.kind
  ),
  gone as (
    select g.kind, f.name
    from file_gone as g join file as f on f.person_id = $1 and f.id = g.file_id
    union all
    select 'link', $9::text
    from target as t cross join jsonb_array_elements(t.links) as l
    where l = $8::jsonb
  ),
  updated as (
    update memory set
      links = (select coalesce(jsonb_agg(l order by n), '[]'::jsonb)
        from jsonb_array_elements(links) with ordinality as e(l, n) where l is distinct from $8::jsonb),
      seq = (select coalesce(max(seq), 0) + 1 from thread where person_id = $1)
    where person_id = $1 and id = $6 and exists (select 1 from gone)
    returning ${columns}
  ),
  inserted as (
    insert into thread (person_id, seq, id, kind, item_id, run_id, model, body)
    select $1, u.seq, $2, 'memory', u."scopeId", $3, $4, ${memoryBody("detach", "u", "$10")}
      || jsonb_build_object('attachment', jsonb_build_object('kind', g.kind, 'name', g.name))
    from updated as u cross join gone as g
    returning ${rowColumns}
  )`,
  "select i.*, to_jsonb(u) as memory from inserted as i cross join updated as u",
);
