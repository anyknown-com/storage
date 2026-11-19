import type { Query } from "../query";
import { lostSeqRace } from "../thread/lost-seq-race";
import { columns as rowColumns, type NewThreadRow, type ThreadRow } from "../thread/row";
import { changeStatement } from "./change-statement";
import { columns as itemColumns, type Item, type ItemChange } from "./item";

const tail = `,
  extra as (
    insert into thread (person_id, seq, id, kind, item_id, run_id, model, body)
    select $1, a.seq + e.n, (e.value->>'id')::uuid, e.value->>'kind', (e.value->>'itemId')::uuid,
      (e.value->>'runId')::uuid, e.value->>'model', e.value->'body'
    from added as a cross join jsonb_array_elements($23::jsonb) with ordinality as e (value, n)
    returning ${rowColumns}
  )
  select a.*, to_jsonb(s) as item,
    (select coalesce(jsonb_agg(to_jsonb(e) order by e.seq), '[]') from extra as e) as extras
  from added as a cross join stored as s`;

const selectRows = `select ${rowColumns} from thread where person_id = $1 and id = any($2::uuid[]) order by seq`;

const selectItem = `select ${itemColumns} from item where person_id = $1 and id = $2`;

type Dated<Row, Key extends keyof Row> = Omit<Row, Key> & Record<Key, string>;

type Changed = ThreadRow & {
  item: Dated<Item, "stateAt" | "createdAt">;
  extras: Dated<ThreadRow, "createdAt">[];
};

export async function applyChangeWithRow(
  query: Query,
  change: ItemChange,
  extras: readonly Omit<NewThreadRow, "personId">[],
): Promise<{ row: ThreadRow; item: Item; extras: ThreadRow[] }> {
  const { ctes, params: changeParams } = changeStatement(change);
  const statement = `${ctes}${tail}`;

  const params = [
    ...changeParams,
    JSON.stringify(
      extras.map(({ id, kind, itemId, runId, model, body }) => ({
        id,
        kind,
        itemId: itemId ?? null,
        runId: runId ?? null,
        model: model ?? null,
        body,
      })),
    ),
  ];

  const [changed] = await query<Changed>(statement, params).catch((error: unknown) => {
    if (lostSeqRace(error)) return query<Changed>(statement, params);

    throw error;
  });

  if (changed) {
    const { item: stored, extras: added, ...row } = changed;

    return {
      row,
      item: { ...stored, stateAt: new Date(stored.stateAt), createdAt: new Date(stored.createdAt) },
      extras: added.map((extra) => ({ ...extra, createdAt: new Date(extra.createdAt) })),
    };
  }

  const rows = await query<ThreadRow>(selectRows, [
    change.personId,
    [change.rowId, ...extras.map(({ id }) => id)],
  ]);

  const row = rows.find(({ id }) => id === change.rowId)!;
  const [stored] = await query<Item>(selectItem, [change.personId, row.itemId]);

  return { row, item: stored, extras: rows.filter((each) => each !== row) };
}
