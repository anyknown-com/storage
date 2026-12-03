import type { Query } from "../query";

const statement = `with gone as (delete from orphan_seen where seen_at < $1 returning 1)
  select count(*)::int as n from gone`;

export async function forgetParkedBefore(query: Query, before: Date): Promise<number> {
  const [row] = await query<{ n: number }>(statement, [before]);

  return row.n;
}
