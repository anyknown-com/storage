import type { Query } from "../query";
import { scrubbed } from "./file";

const statement = `insert into file (person_id, id, purge_pending, purged_at) values ($1, $2, true, now())
  on conflict (person_id, id) do update set ${scrubbed}`;

export async function upsertPurged(query: Query, personId: string, id: string): Promise<void> {
  await query(statement, [personId, id]);
}
