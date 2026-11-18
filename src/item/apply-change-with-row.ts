import type { Query } from "../query";
import { lostSeqRace } from "../thread/lost-seq-race";
import { columns as rowColumns, type NewThreadRow, type ThreadRow } from "../thread/row";
import { columns as itemColumns, type Item, type ItemChange } from "./item";

const nowAtJsDatePrecision = "date_trunc('milliseconds', now())";

const change = `with next as (
    select $3::uuid as id, $6::uuid as parent_id, $7::boolean as goal, $8::text as title,
      $9::text as done_definition, $10::text as owner, $11::text as state, $12::text as priority,
      $13::text as start_date, $14::text as due_date, $15::text as expire_date,
      $16::text[] as said, $17::text as rank,
      case when prev.state = $11::text then prev.state_at
        else ${nowAtJsDatePrecision} end as state_at,
      coalesce(prev.created_at, ${nowAtJsDatePrecision}) as created_at
    from (values (1)) as one (x)
    left join item as prev on prev.person_id = $1::uuid and prev.id = $3::uuid
  ),
  added as (
    insert into thread (person_id, seq, id, kind, item_id, run_id, model, body)
    select $1, (select coalesce(max(seq), 0) + 1 from thread where person_id = $1), $2::uuid,
      'outline', n.id, $4::uuid, $5::text,
      jsonb_build_object('op', $18::text, 'by', $19::text, 'input', $20::int,
        'fields', to_jsonb($21::text[]), 'item', jsonb_build_object('id', n.id,
          'parentId', n.parent_id, 'goal', n.goal, 'title', n.title,
          'doneDefinition', n.done_definition, 'owner', n.owner, 'state', n.state,
          'priority', n.priority, 'startDate', n.start_date, 'dueDate', n.due_date,
          'expireDate', n.expire_date, 'said', to_jsonb(n.said), 'rank', n.rank,
          'stateAt', n.state_at, 'createdAt', n.created_at))
    from next as n
    on conflict (person_id, id) do nothing
    returning ${rowColumns}
  ),
  stored as (
    insert into item (person_id, id, parent_id, goal, title, done_definition, owner, state,
      priority, start_date, due_date, expire_date, said, rank, seq, state_at, created_at)
    select $1, n.id, n.parent_id, n.goal, n.title, n.done_definition, n.owner, n.state,
      n.priority, n.start_date, n.due_date, n.expire_date, n.said, n.rank, a.seq, n.state_at,
      n.created_at
    from next as n cross join added as a
    on conflict (person_id, id) do update set parent_id = excluded.parent_id,
      goal = excluded.goal, title = excluded.title, done_definition = excluded.done_definition,
      owner = excluded.owner, state = excluded.state, priority = excluded.priority,
      start_date = excluded.start_date, due_date = excluded.due_date,
      expire_date = excluded.expire_date, said = excluded.said, rank = excluded.rank,
      seq = excluded.seq, state_at = excluded.state_at
    returning ${itemColumns}
  ),
  extra as (
    insert into thread (person_id, seq, id, kind, item_id, run_id, model, body)
    select $1, a.seq + 1, $22::uuid, $23::text, $24::uuid, $25::uuid, $26::text, $27::jsonb
    from added as a
    returning ${rowColumns}
  )
  select a.*, to_jsonb(s) as item, to_jsonb(e) as extra
  from added as a cross join stored as s cross join extra as e`;

const selectRows = `select ${rowColumns} from thread where person_id = $1 and id in ($2, $3) order by seq`;

const selectItem = `select ${itemColumns} from item where person_id = $1 and id = $2`;

type Dated<Row, Key extends keyof Row> = Omit<Row, Key> & Record<Key, string>;

type Changed = ThreadRow & {
  item: Dated<Item, "stateAt" | "createdAt">;
  extra: Dated<ThreadRow, "createdAt">;
};

export async function applyChangeWithRow(
  query: Query,
  { personId, rowId, runId, model, op, by, input, fields, item }: ItemChange,
  extra: Omit<NewThreadRow, "personId">,
): Promise<{ row: ThreadRow; item: Item; extra: ThreadRow }> {
  const params = [
    personId,
    rowId,
    item.id,
    runId ?? null,
    model ?? null,
    item.parentId,
    item.goal,
    item.title,
    item.doneDefinition,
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
    extra.id,
    extra.kind,
    extra.itemId ?? null,
    extra.runId ?? null,
    extra.model ?? null,
    extra.body,
  ];

  const [changed] = await query<Changed>(change, params).catch((error: unknown) => {
    if (lostSeqRace(error)) return query<Changed>(change, params);

    throw error;
  });

  if (changed) {
    const { item: stored, extra: added, ...row } = changed;

    return {
      row,
      item: { ...stored, stateAt: new Date(stored.stateAt), createdAt: new Date(stored.createdAt) },
      extra: { ...added, createdAt: new Date(added.createdAt) },
    };
  }

  const [row, storedExtra] = await query<ThreadRow>(selectRows, [personId, rowId, extra.id]);
  const [stored] = await query<Item>(selectItem, [personId, row.itemId]);

  return { row, item: stored, extra: storedExtra };
}
