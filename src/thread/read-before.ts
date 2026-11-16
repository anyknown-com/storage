import type { Query } from "../query";
import { columns, type ThreadRow } from "./row";

const select = `select * from (select ${columns} from thread where person_id = $1 and seq < $2 order by seq desc limit $3) before order by seq`;

export function readBefore(
  query: Query,
  personId: string,
  beforeSeq: number,
  limit: number,
): Promise<ThreadRow[]> {
  return query<ThreadRow>(select, [personId, beforeSeq, limit]);
}
