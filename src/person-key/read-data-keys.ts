import type { Query } from "../query";
import type { DataKey } from "./data-key";

const select = `select n, wrapped, iv, ring_key_id as "ringKeyId" from person_key
  where person_id = $1 order by n`;

export async function readDataKeys(query: Query, personId: string): Promise<DataKey[]> {
  return query<DataKey>(select, [personId]);
}
