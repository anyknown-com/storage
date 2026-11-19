import type { Query } from "../../query";
import { columns, type PurgeJob } from "./purge-job";

// The step stays, so the next run tries it again.
const statement = `update purge_job set attempts = attempts + 1, error = $3, updated_at = now()
  where person_id = $1 and id = $2 and state = 'open'
  returning ${columns}`;

export async function failJob(
  query: Query,
  personId: string,
  id: string,
  error: string,
): Promise<PurgeJob | null> {
  const [job] = await query<PurgeJob>(statement, [personId, id, error]);

  return job ?? null;
}
