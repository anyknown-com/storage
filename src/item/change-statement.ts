import type { Json } from "../seal";
import type { Store } from "../store";
import { columns as rowColumns } from "../thread/row";
import { columns as itemColumns, type ItemChange } from "./item";

const nowAtJsDatePrecision = "date_trunc('milliseconds', now())";

const ctesOf = (nextSeq: string) => `with next as (
    select $3::uuid as id, $6::uuid as parent_id, $7::boolean as goal, $8::text as title,
      $9::text as done_definition, $10::text as owner, $11::text as state, $12::text as priority,
      $13::text as start_date, $14::text as due_date, $15::text as expire_date,
      $16::text[] as said, $17::text as rank,
      case when prev.state = $11::text then prev.state_at
        else ${nowAtJsDatePrecision} end as state_at,
      coalesce(prev.created_at, ${nowAtJsDatePrecision}) as created_at,
      case when $19::text = 'person' and $18::text = 'set' then null
        else coalesce($23::jsonb, prev.origin, case when $18::text = 'add' then parent.origin end)
        end as origin
    from (values (1)) as one (x)
    left join item as prev on prev.person_id = $1::uuid and prev.id = $3::uuid
    left join item as parent on parent.person_id = $1::uuid and parent.id = $6::uuid
  ),
  added as (
    insert into thread (person_id, seq, id, kind, item_id, run_id, model, body)
    select $1, ${nextSeq}, $2::uuid, 'outline', n.id, $4::uuid, $5::text,
      jsonb_build_object('op', $18::text, 'by', $19::text, 'input', $20::int,
        'fields', to_jsonb($21::text[]), 'item', jsonb_build_object('id', n.id,
          'parentId', n.parent_id, 'goal', n.goal, 'title', n.title,
          'doneDefinition', coalesce(n.done_definition, $24::text), 'owner', n.owner,
          'state', n.state, 'priority', n.priority, 'startDate', n.start_date,
          'dueDate', n.due_date, 'expireDate', n.expire_date, 'said', to_jsonb(n.said),
          'rank', n.rank, 'origin', coalesce(n.origin, to_jsonb($24::text)),
          'stateAt', n.state_at, 'createdAt', n.created_at))
        || case when $22::text is null then '{}'::jsonb
          else jsonb_build_object('proof', $22::text) end
    from next as n
    on conflict (person_id, id) do nothing
    returning ${rowColumns}
  ),
  stored as (
    insert into item (person_id, id, parent_id, goal, title, done_definition, owner, state,
      priority, start_date, due_date, expire_date, said, rank, origin, seq, state_at, created_at)
    select $1, n.id, n.parent_id, n.goal, n.title, n.done_definition, n.owner, n.state,
      n.priority, n.start_date, n.due_date, n.expire_date, n.said, n.rank, n.origin, a.seq,
      n.state_at, n.created_at
    from next as n cross join added as a
    on conflict (person_id, id) do update set parent_id = excluded.parent_id,
      goal = excluded.goal, title = excluded.title, done_definition = excluded.done_definition,
      owner = excluded.owner, state = excluded.state, priority = excluded.priority,
      start_date = excluded.start_date, due_date = excluded.due_date,
      expire_date = excluded.expire_date, said = excluded.said, rank = excluded.rank,
      origin = excluded.origin, seq = excluded.seq, state_at = excluded.state_at
    returning ${itemColumns}
  )`;

export async function changeStatement(
  store: Store,
  { personId, rowId, runId, model, op, by, input, fields, item, proof }: ItemChange,
  nextSeq = "thread_next_seq($1)",
): Promise<{ ctes: string; params: unknown[] }> {
  const seal = (value: Json) => store.vault.seal(personId, value);

  const params = [
    personId,
    rowId,
    item.id,
    runId ?? null,
    model ?? null,
    item.parentId,
    item.goal,
    await seal(item.title),
    item.doneDefinition === null ? null : await seal(item.doneDefinition),
    item.owner,
    item.state,
    item.priority,
    item.startDate,
    item.dueDate,
    item.expireDate,
    item.said,
    item.rank,
    op,
    by,
    input,
    fields,
    proof === undefined ? null : await seal(proof),
    item.origin ? JSON.stringify(await seal(item.origin)) : null,
    await seal(null),
  ];

  return { ctes: ctesOf(nextSeq), params };
}
