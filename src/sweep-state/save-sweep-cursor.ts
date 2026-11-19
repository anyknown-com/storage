import type { Query } from "../query";

const upsert = `insert into sweep_state (name, cursor) values ($1, $2)
  on conflict (name) do update set cursor = excluded.cursor, updated_at = now(),
    started_at = case when excluded.cursor is null then now() else sweep_state.started_at end`;

export async function saveSweepCursor(
  query: Query,
  name: string,
  cursor: string | null,
): Promise<void> {
  await query(upsert, [name, cursor]);
}
