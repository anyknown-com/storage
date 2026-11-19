import type { Query } from "../query";
import { columns, type ThreadKind, type ThreadRow } from "./row";

const select = `select * from (select ${columns} from thread where person_id = $1 and seq < $2 and ($4::text[] is null or kind <> all($4)) order by seq desc limit $3) before order by seq`;

export function readBefore(
  query: Query,
  personId: string,
  beforeSeq: number,
  limit: number,
  except?: ThreadKind[],
): Promise<ThreadRow[]> {
  return query<ThreadRow>(select, [personId, beforeSeq, limit, except ?? null]);
}
