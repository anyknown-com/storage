import { columns as rowColumns } from "../../thread/row";
import { columns } from "../memory";
import { memoryBody } from "./memory-body";
import { withReplay } from "./with-replay";

export const linkChangedStatement = withReplay(
  `target as (
    select m.id, l->>'name' as name
    from memory as m cross join jsonb_array_elements(m.links) as l
    where m.person_id = $1 and m.id = $6 and m.state = 'live' and not m.purge_pending
      and l->>'url' = $7::text
      and l->>'hash' <> $8::text and l->>'changedAt' is null
      and not exists (select 1 from known)
  ),
  updated as (
    update memory set
      links = (select jsonb_agg(case when l->>'url' = $7::text
          then l || jsonb_build_object('changedAt', now()) else l end order by n)
        from jsonb_array_elements(links) with ordinality as e(l, n)),
      seq = (select coalesce(max(seq), 0) + 1 from thread where person_id = $1)
    where person_id = $1 and id in (select id from target)
    returning ${columns}
  ),
  inserted as (
    insert into thread (person_id, seq, id, kind, item_id, run_id, model, body)
    select $1, u.seq, $2, 'memory', u."scopeId", $3, $4, ${memoryBody("link-changed", "u")}
      || jsonb_build_object('attachment', jsonb_build_object('kind', 'link', 'name', t.name))
    from updated as u join target as t on t.id = u.id
    returning ${rowColumns}
  )`,
  "select i.*, to_jsonb(u) as memory from inserted as i cross join updated as u",
);
