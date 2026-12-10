import type { Query } from "../query";
import type { SnapshotKey } from "./search-snapshot";

const statement = `update search_snapshot set state = 'lost'
  where person_id = $1 and key = $2 and state = 'live'
    and not exists (select from person as p where p.id = search_snapshot.person_id and p.importing)
  returning key`;

export async function markSearchSnapshotLost(
  query: Query,
  snapshot: SnapshotKey,
): Promise<boolean> {
  const marked = await query(statement, [snapshot.personId, snapshot.key]);

  return marked.length > 0;
}
