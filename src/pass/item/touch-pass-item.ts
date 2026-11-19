import type { Query } from "../../query";

const touch = `with opened as (select pass_person_open($1))
  update pass_item set used_at = now() from opened where person_id = $1 and id = $2
  returning id`;

export async function touchPassItem(
  query: Query,
  personId: string,
  itemId: string,
): Promise<boolean> {
  const touched = await query(touch, [personId, itemId]);

  return touched.length > 0;
}
