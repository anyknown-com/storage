import type { Query } from "../query";
import { columns, type ThreadKind, type ThreadRow } from "./row";

const select = `select ${columns} from thread where person_id = $1 and seq > $2 and ($4::text[] is null or kind <> all($4)) order by seq limit $3`;

export function readRows(
  query: Query,
  personId: string,
  afterSeq: number,
  limit?: number,
  except?: ThreadKind[],
): Promise<ThreadRow[]> {
  return query<ThreadRow>(select, [personId, afterSeq, limit ?? null, except ?? null]);
}
