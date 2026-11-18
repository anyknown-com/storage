import type { Query } from "../query";
import { lostSeqRace } from "../thread/lost-seq-race";
import { columns as rowColumns, type NewThreadRow, type ThreadRow } from "../thread/row";
import { changeStatement } from "./change-statement";
import { columns as itemColumns, type Item, type ItemChange } from "./item";

const tail = `,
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
  change: ItemChange,
  extra: Omit<NewThreadRow, "personId">,
): Promise<{ row: ThreadRow; item: Item; extra: ThreadRow }> {
  const { ctes, params: changeParams } = changeStatement(change);
  const statement = `${ctes}${tail}`;

  const params = [
    ...changeParams,
    extra.id,
    extra.kind,
    extra.itemId ?? null,
    extra.runId ?? null,
    extra.model ?? null,
    JSON.stringify(extra.body),
  ];

  const [changed] = await query<Changed>(statement, params).catch((error: unknown) => {
    if (lostSeqRace(error)) return query<Changed>(statement, params);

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

  const [row, storedExtra] = await query<ThreadRow>(selectRows, [
    change.personId,
    change.rowId,
    extra.id,
  ]);

  const [stored] = await query<Item>(selectItem, [change.personId, row.itemId]);

  return { row, item: stored, extra: storedExtra };
}
