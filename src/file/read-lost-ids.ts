import type { Query } from "../query";

const select = `select id from file
  where person_id = $1 and input_seq is not null and lost_at is not null
    and not purge_pending and purged_at is null
    and not exists (select from person where id = $1 and deleting_at is not null)
  order by id`;

export async function readLostIds(query: Query, personId: string): Promise<string[]> {
  const rows = await query<{ id: string }>(select, [personId]);

  return rows.map(({ id }) => id);
}
