import type { Query } from "../query";

const select = `select started_at as "startedAt" from sweep_state where name = $1`;

export async function readSweepStartedAt(query: Query, name: string): Promise<Date | null> {
  const [row] = await query<{ startedAt: Date }>(select, [name]);

  return row?.startedAt ?? null;
}
