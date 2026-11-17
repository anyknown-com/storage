import type { Query } from "../query";
import { columns, type Item } from "./item";

const selectAnyStateOrAge = `select ${columns} from item where person_id = $1 and id = $2`;

export async function readItem(
  query: Query,
  personId: string,
  itemId: string,
): Promise<Item | null> {
  const [item] = await query<Item>(selectAnyStateOrAge, [personId, itemId]);

  return item ?? null;
}
