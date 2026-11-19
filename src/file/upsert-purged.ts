import type { Query } from "../query";
import { scrubbed } from "./file";

const statement = `with links as (
    delete from memory_file where person_id = $1 and file_id = $2
  )
  insert into file (person_id, id, purge_pending, purged_at) values ($1, $2, true, now())
  on conflict (person_id, id) do update set ${scrubbed}`;

export async function upsertPurged(query: Query, personId: string, id: string): Promise<void> {
  await query(statement, [personId, id]);
}
