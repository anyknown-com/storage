import type { Query } from "../query";

const statement = `delete from pending_bytes where made_at < $1 and upload_id is null`;

export async function dropIntentsBefore(query: Query, before: Date): Promise<void> {
  await query(statement, [before]);
}
