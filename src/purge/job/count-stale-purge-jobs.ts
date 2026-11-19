import type { Query } from "../../query";

const count = `select count(*)::int as count from purge_job
  where state = 'open' and created_at < $1`;

export async function countStalePurgeJobs(query: Query, before: Date): Promise<number> {
  const [row] = await query<{ count: number }>(count, [before]);

  return row?.count ?? 0;
}
