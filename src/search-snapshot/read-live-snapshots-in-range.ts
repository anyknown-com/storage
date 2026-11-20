import type { Query } from "../query";
import type { SnapshotKey } from "./search-snapshot";

const select = `select person_id as "personId", key from search_snapshot
  where state = 'live' and key collate "C" > $1 and ($2::text is null or key collate "C" <= $2)
  order by key collate "C"`;

export function readLiveSnapshotsInRange(
  query: Query,
  after: string,
  through: string | null,
): Promise<SnapshotKey[]> {
  return query<SnapshotKey>(select, [after, through]);
}
