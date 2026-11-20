import type { Query } from "../query";
import type { SnapshotKey } from "./search-snapshot";

const statement = `delete from search_snapshot
  where person_id = $1 and key = $2 and state = 'retired'`;

export async function deleteSearchSnapshot(query: Query, snapshot: SnapshotKey): Promise<void> {
  await query(statement, [snapshot.personId, snapshot.key]);
}
