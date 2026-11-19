import { columns as rowColumns } from "../../thread/row";
import { columns } from "../memory";
import { memoryBody } from "./memory-body";
import { withReplay } from "./with-replay";

export const attachStatement = withReplay(
  `target as (
    select id, links from memory
    where person_id = $1 and id = $6 and state = 'live' and not purge_pending
      and not exists (select 1 from known)
  ),
  file_added as (
    select f.id as file_id, $8::text as kind, f.name
    from target as t join file as f
      on f.person_id = $1 and f.id = $7::uuid and not f.purge_pending
    where not exists (select 1 from memory_file as m
      where m.person_id = $1 and m.memory_id = t.id and m.file_id = f.id)
  ),
  link_added as (
    select $9::jsonb || jsonb_build_object('addedAt', now(), 'changedAt', null, 'state', 'ok') as link
    from target as t
    where $9::jsonb is not null and not exists (select 1 from jsonb_array_elements(t.links) as l
      where l->>'url' = $9::jsonb->>'url')
  ),
  added as (
    select kind, name from file_added
    union all
    select 'link', link->>'name' from link_added
  ),
  updated as (
    update memory set
      links = links || coalesce((select jsonb_agg(link) from link_added), '[]'::jsonb),
      seq = (select coalesce(max(seq), 0) + 1 from thread where person_id = $1)
    where person_id = $1 and id = $6 and exists (select 1 from added)
    returning ${columns}
  ),
  attached as (
    insert into memory_file (person_id, memory_id, file_id, kind)
    select $1, u.id, a.file_id, a.kind from updated as u cross join file_added as a
  ),
  inserted as (
    insert into thread (person_id, seq, id, kind, item_id, run_id, model, body)
    select $1, u.seq, $2, 'memory', u."scopeId", $3, $4, ${memoryBody("attach", "u")}
      || jsonb_build_object('attachment', jsonb_build_object('kind', a.kind, 'name', a.name))
    from updated as u cross join added as a
    returning ${rowColumns}
  )`,
  "select i.*, to_jsonb(u) as memory from inserted as i cross join updated as u",
);
