import type { Query } from "../query";
import type { SnapshotKey } from "./search-snapshot";

const statement = `delete from search_snapshot
  where state = 'staged' and staged_at < now() - interval '1 hour'
  returning person_id as "personId", key`;

export function deleteStaleStaged(query: Query): Promise<SnapshotKey[]> {
  return query<SnapshotKey>(statement);
}
