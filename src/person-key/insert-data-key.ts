import type { Query } from "../query";
import type { DataKeyRow } from "./data-key";

const insert = `insert into person_key (person_id, n, wrapped, iv, ring_key_id)
  values ($1, $2, $3, $4, $5)
  on conflict (person_id, n) do nothing`;

export async function insertDataKey(query: Query, row: DataKeyRow): Promise<void> {
  await query(insert, [row.personId, row.n, row.wrapped, row.iv, row.ringKeyId]);
}
