import type { Query } from "../query";
import type { DataKeyRow } from "./data-key";

const update = `update person_key set wrapped = $3, iv = $4, ring_key_id = $5
  where person_id = $1 and n = $2`;

export async function rewrapDataKey(query: Query, row: DataKeyRow): Promise<void> {
  await query(update, [row.personId, row.n, row.wrapped, row.iv, row.ringKeyId]);
}
