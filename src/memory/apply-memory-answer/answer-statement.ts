import { columns as rowColumns } from "../../thread/row";
import { memoryBody } from "../apply-memory/memory-body";
import { columns } from "../memory";
import type { MemoryAnswerChange } from "./memory-answer-change";

export function answerStatement(action: MemoryAnswerChange["action"]): string {
  return `with open as (
    select not exists (select 1 from person where id = $1 and deleting_at is not null) as ok
  ),
  known as (
    select ${rowColumns} from thread where person_id = $1 and id = $6 and kind = 'input'
  ),
  answered as (
    insert into thread (person_id, seq, id, kind, item_id, run_id, model, body)
    select $1, thread_next_seq($1, 2), $6, 'input', $7, $8, $9, $10::jsonb
    where not exists (select 1 from known) and (select ok from open)
    on conflict (person_id, id) do nothing
    returning ${rowColumns}
  ),
  proposal as (
    select p.*, a.seq as answer_seq
    from answered as a cross join jsonb_to_record($11::jsonb) as p(
      action text, "memoryId" uuid, rev bigint, memory jsonb, scope uuid, read text, source text,
      "fromSeq" bigint
    )
  ),
  target as (
    select m.* from memory as m join proposal as p on m.id = p."memoryId" and m.seq = p.rev
    where m.person_id = $1 and m.state = 'live' and not m.purge_pending
    for update of m
  ),
  added as (
    insert into memory (person_id, id, scope_id, read, title, "when", body, links, source, agreed,
      always_seq, always_rev, scope_by, read_by, state, replaces, from_seq, seq, cite, category)
    select $1, c.id, c."scopeId", c.read, c.title, c."when", c.body, coalesce(t.links, '[]'::jsonb),
      c.source, c.read = 'always' and c.source = 'ai', p.answer_seq, p.rev, 'person', 'person',
      'live', t.id, coalesce(p."fromSeq", p.answer_seq), p.answer_seq + 1, coalesce(t.cite, true), t.category
    from proposal as p left join target as t on true
    cross join jsonb_to_record(p.memory) as c(
      id uuid, "scopeId" uuid, read text, title text, "when" text, body text, source text
    )
    where p.action = 'add' or (p.action = 'replace' and t.id is not null)
    ${action === "add" ? "on conflict (person_id, id) do nothing" : ""}
    returning *
  ),
  retired as (
    update memory as m set state = 'replaced', replaced_by = a.id, seq = a.seq, state_at = now()
    from added as a where m.person_id = $1 and m.id = a.replaces
  ),
  copied as (
    insert into memory_file (person_id, memory_id, file_id, kind, added_at)
    select $1, a.id, f.file_id, f.kind, f.added_at
    from added as a join memory_file as f on f.person_id = $1 and f.memory_id = a.replaces
  ),
  edited as (
    update memory as m set
      scope_id = case when $11::jsonb ? 'scope' then p.scope else m.scope_id end,
      scope_by = case when $11::jsonb ? 'scope' then 'person' else m.scope_by end,
      read = coalesce(p.read, m.read),
      read_by = case when p.read is not null then 'person' else m.read_by end,
      source = coalesce(p.source, m.source),
      agreed = case when p.read is null and p.source is null then m.agreed
        else coalesce(p.read, m.read) = 'always' and coalesce(p.source, m.source) = 'ai' end,
      always_seq = p.answer_seq, always_rev = p.rev, seq = p.answer_seq + 1,
      state = case when p.action = 'delete' then 'deleted' else m.state end,
      state_at = case when p.action = 'delete' then now() else m.state_at end
    from proposal as p cross join target as t
    where m.person_id = $1 and m.id = t.id and p.action in ('set', 'delete')
    returning m.*
  ),
  changed as (
    select ${columns} from added
    union all select ${columns} from edited
  ),
  recorded as (
    insert into thread (person_id, seq, id, kind, item_id, run_id, model, body)
    select $1, m.seq, $2, 'memory', m."scopeId", $3, $4, ${memoryBody(action, "m", "$12")}
      || case when p.action = 'replace' then
        jsonb_build_object('replaces', jsonb_build_object('id', t.id, 'title', t.title))
      when p.action = 'set' then jsonb_build_object('fields', to_jsonb(array_remove(array[
        case when $11::jsonb ? 'scope' then 'scope' end,
        case when p.read is not null then 'read' end
      ], null))) else '{}'::jsonb end
    from changed as m cross join proposal as p left join target as t on true
    returning ${rowColumns}
  ),
  writes as (
    select to_jsonb(r) as "memoryRow", to_jsonb(m) as memory
    from recorded as r cross join changed as m
    union all
    select to_jsonb(r), to_jsonb(m) from known as k
    join lateral (select ${rowColumns} from thread
      where person_id = $1 and id = $2 and seq = k.seq + 1 and kind = 'memory') as r on true
    join lateral (select ${columns} from memory
      where person_id = $1 and id = (r.body->>'memoryId')::uuid) as m on true
  )
  select a.*, w.*, o.ok as open from open as o
  left join (select * from answered union all select * from known) as a on true
  left join writes as w on true`;
}
