import type { Store } from "../store";
import { lostSeqRace } from "../thread/lost-seq-race";
import { openRow } from "../thread/open-row";
import { columns as rowColumns, type ThreadRow } from "../thread/row";
import { changeStatement } from "./change-statement";
import { columns as itemColumns, type Item, type ItemChange } from "./item";
import { openItem } from "./open-item";

const tail = `
  select a.*, to_jsonb(s) as item from added as a cross join stored as s`;

const selectRow = `select ${rowColumns} from thread where person_id = $1 and id = $2`;

const selectItem = `select ${itemColumns} from item where person_id = $1 and id = $2`;

type Changed = ThreadRow & {
  item: Omit<Item, "stateAt" | "createdAt"> & Record<"stateAt" | "createdAt", string>;
};

export async function applyChange(
  store: Store,
  change: ItemChange,
): Promise<{ row: ThreadRow; item: Item }> {
  const { query } = store;
  const { ctes, params } = await changeStatement(store, change);
  const statement = `${ctes}${tail}`;

  const [changed] = await query<Changed>(statement, params).catch((error: unknown) => {
    if (lostSeqRace(error)) return query<Changed>(statement, params);

    throw error;
  });

  if (changed) {
    const { item: stored, ...row } = changed;

    return {
      row: await openRow(store, change.personId, row),
      item: await openItem(store, change.personId, {
        ...stored,
        stateAt: new Date(stored.stateAt),
        createdAt: new Date(stored.createdAt),
      }),
    };
  }

  const [row] = await query<ThreadRow>(selectRow, [change.personId, change.rowId]);
  const [stored] = await query<Item>(selectItem, [change.personId, row.itemId]);

  return {
    row: await openRow(store, change.personId, row),
    item: await openItem(store, change.personId, stored),
  };
}
