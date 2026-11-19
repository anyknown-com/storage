import type { Query } from "../query";

const select = `select cursor from sweep_state where name = $1`;

export async function readSweepCursor(query: Query, name: string): Promise<string | null> {
  const [row] = await query<{ cursor: string | null }>(select, [name]);

  return row?.cursor ?? null;
}
