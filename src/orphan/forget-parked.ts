import type { Query } from "../query";

const statement = `delete from orphan_seen where key = any($1::text[])`;

export async function forgetParked(query: Query, keys: string[]): Promise<void> {
  if (keys.length === 0) return;

  await query(statement, [keys]);
}
