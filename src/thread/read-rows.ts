import type { Query } from "../query";
import { columns, type ThreadRow } from "./row";

const select = `select ${columns} from thread where person_id = $1 and seq > $2 order by seq limit $3`;

export function readRows(
  query: Query,
  personId: string,
  afterSeq: number,
  limit?: number,
): Promise<ThreadRow[]> {
  return query<ThreadRow>(select, [personId, afterSeq, limit ?? null]);
}
