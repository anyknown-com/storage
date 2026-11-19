import type { Query } from "../query";

// a second mark keeps the first time
const statement = `update person set deleting_at = coalesce(deleting_at, now()) where id = $1`;

export async function markDeleting(query: Query, personId: string): Promise<void> {
  await query(statement, [personId]);
}
