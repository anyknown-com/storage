import type { Store } from "../store";
import { columns, type Item } from "./item";
import { openItem } from "./open-item";

const selectAnyStateOrAge = `select ${columns} from item where person_id = $1 and id = $2`;

export async function readItem(
  store: Store,
  personId: string,
  itemId: string,
): Promise<Item | null> {
  const [item] = await store.query<Item>(selectAnyStateOrAge, [personId, itemId]);

  return item ? openItem(store, personId, item) : null;
}
