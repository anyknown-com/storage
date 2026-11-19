import type { Query } from "../query";

const select = `select id from file
  where person_id = $1 and lost_at is not null and purged_at is null
  order by id`;

export async function readLostIds(query: Query, personId: string): Promise<string[]> {
  const rows = await query<{ id: string }>(select, [personId]);

  return rows.map(({ id }) => id);
}
