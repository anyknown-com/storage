import type { Query } from "../query";
import { lostSeqRace } from "../thread/lost-seq-race";
import { columns as rowColumns, type ThreadRow } from "../thread/row";
import { changeStatement } from "./change-statement";
import { columns as itemColumns, type Item, type ItemChange } from "./item";

const tail = `
  select a.*, to_jsonb(s) as item from added as a cross join stored as s`;

const selectRow = `select ${rowColumns} from thread where person_id = $1 and id = $2`;

const selectItem = `select ${itemColumns} from item where person_id = $1 and id = $2`;

type Changed = ThreadRow & {
  item: Omit<Item, "stateAt" | "createdAt"> & Record<"stateAt" | "createdAt", string>;
};

export async function applyChange(
  query: Query,
  change: ItemChange,
): Promise<{ row: ThreadRow; item: Item }> {
  const { ctes, params } = changeStatement(change);
  const statement = `${ctes}${tail}`;

  const [changed] = await query<Changed>(statement, params).catch((error: unknown) => {
    if (lostSeqRace(error)) return query<Changed>(statement, params);

    throw error;
  });

  if (changed) {
    const { item: stored, ...row } = changed;

    return {
      row,
      item: { ...stored, stateAt: new Date(stored.stateAt), createdAt: new Date(stored.createdAt) },
    };
  }

  const [row] = await query<ThreadRow>(selectRow, [change.personId, change.rowId]);
  const [stored] = await query<Item>(selectItem, [change.personId, row.itemId]);

  return { row, item: stored };
}
