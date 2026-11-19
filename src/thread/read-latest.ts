import type { Query } from "../query";
import { columns, type ThreadKind, type ThreadRow } from "./row";

const select = `select * from (select ${columns} from thread where person_id = $1 and ($3::text[] is null or kind = any($3)) and ($4::text[] is null or kind <> all($4)) order by seq desc limit $2) latest order by seq`;

export function readLatest(
  query: Query,
  personId: string,
  limit: number,
  kinds?: ThreadKind[],
  except?: ThreadKind[],
): Promise<ThreadRow[]> {
  return query<ThreadRow>(select, [personId, limit, kinds ?? null, except ?? null]);
}
