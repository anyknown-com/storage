import type { Store } from "../store";

// a second mark keeps the first time
const statement = `update person set deleting_at = coalesce(deleting_at, now()) where id = $1`;

export async function markDeleting({ query }: Store, personId: string): Promise<void> {
  await query(statement, [personId]);
}
