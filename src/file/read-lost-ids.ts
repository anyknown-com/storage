import type { Query } from "../query";
import { lostAttachment } from "./file";

const select = `select f.id from file as f
  where f.person_id = $1 and ${lostAttachment}
    and not exists (select from person where id = $1 and deleting_at is not null)
  order by id`;

export async function readLostIds(query: Query, personId: string): Promise<string[]> {
  const rows = await query<{ id: string }>(select, [personId]);

  return rows.map(({ id }) => id);
}
