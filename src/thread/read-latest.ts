import type { Query } from "../query";
import { columns, type ThreadRow } from "./row";

const select = `select * from (select ${columns} from thread where person_id = $1 order by seq desc limit $2) latest order by seq`;

export function readLatest(query: Query, personId: string, limit: number): Promise<ThreadRow[]> {
  return query<ThreadRow>(select, [personId, limit]);
}
