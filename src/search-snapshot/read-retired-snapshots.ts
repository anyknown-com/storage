import type { Query } from "../query";

const select = `select key from search_snapshot
  where person_id = $1 and state = 'retired'
  order by staged_at, key`;

export async function readRetiredSnapshots(query: Query, personId: string): Promise<string[]> {
  const rows = await query<{ key: string }>(select, [personId]);

  return rows.map(({ key }) => key);
}
