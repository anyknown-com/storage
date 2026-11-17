import type { Query } from "../query";
import { columns, type Item } from "./item";

// Any state and age, unlike readItems: an item page can open from an old link.
const select = `select ${columns} from item where person_id = $1 and id = $2`;

export async function readItem(
  query: Query,
  personId: string,
  itemId: string,
): Promise<Item | null> {
  const [item] = await query<Item>(select, [personId, itemId]);

  return item ?? null;
}
