import type { Query } from "../../query";
import type { PassValue, SealedBytes } from "./types";

const select = `select field, key_id as "keyId", iv, sealed from pass_value
  where person_id = $1 and item_id = $2 order by field`;

export async function readPassValues(
  query: Query,
  personId: string,
  itemId: string,
): Promise<PassValue[]> {
  const rows = await query<{ field: string } & SealedBytes>(select, [personId, itemId]);

  return rows.map(({ field, keyId, iv, sealed }) => ({ field, value: { keyId, iv, sealed } }));
}
