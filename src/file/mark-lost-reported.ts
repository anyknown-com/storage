import type { Query } from "../query";

const statement = `update file set lost_reported_at = now()
  where person_id = $1 and id = $2 and lost_at is not null and lost_reported_at is null`;

export async function markLostReported(query: Query, personId: string, id: string): Promise<void> {
  await query(statement, [personId, id]);
}
