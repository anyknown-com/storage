import type { Query } from "../../query";

const remove = `with opened as (select pass_person_open($1))
  delete from pass_item using opened where person_id = $1 and id = $2
  returning id`;

export async function deletePassItem(
  query: Query,
  personId: string,
  itemId: string,
): Promise<boolean> {
  const removed = await query(remove, [personId, itemId]);

  return removed.length > 0;
}
