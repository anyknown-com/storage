import { columns as rowColumns } from "../../thread/row";
import { columns } from "../memory";
import { memoryBody } from "./memory-body";
import { withReplay } from "./with-replay";

export const setStatement = withReplay(
  `target as (
    select id from memory
    where person_id = $1 and id = $6 and state = 'live' and ($7::bigint is null or seq = $7)
      and not purge_pending and not exists (select 1 from known)
  ),
  reserved as (
    select thread_next_seq($1) as seq from target
  ),
  updated as (
    update memory set
      scope_id = case when $8::jsonb ? 'scope' then $9::uuid else scope_id end,
      scope_by = case when $8::jsonb ? 'scope' then $5::text else scope_by end,
      read = coalesce($10::text, read),
      read_by = case when $10::text is null then read_by else $5::text end,
      agreed = case when $10::text is null then agreed
        else $10::text = 'always' and source = 'ai' end,
      always_seq = case when $10::text is null then always_seq
        when $10::text = 'always' and $5::text = 'person' then (select seq from reserved) end,
      always_rev = case when $10::text is null then always_rev
        when $10::text = 'always' and $5::text = 'person' then seq end,
      cite = case when $8::jsonb ? 'cite' then $11::boolean else cite end,
      category = case when $8::jsonb ? 'category' then $12::text else category end,
      seq = (select seq from reserved)
    where person_id = $1 and id in (select id from target)
    returning ${columns}
  ),
  inserted as (
    insert into thread (person_id, seq, id, kind, item_id, run_id, model, body)
    select $1, u.seq, $2, 'memory', u."scopeId", $3, $4, ${memoryBody("set", "u", "$13")}
      || jsonb_build_object('fields', $8::jsonb)
    from updated as u
    returning ${rowColumns}
  )`,
  "select i.*, to_jsonb(u) as memory from inserted as i cross join updated as u",
);
