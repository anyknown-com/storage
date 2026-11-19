import type { Query } from "../../query";
import { columns, type PurgeJob } from "./purge-job";

// Moves past `step` only while the job is still at it, so a second run of the same step changes
// nothing (null). The job is done after its last step.
const statement = `update purge_job
  set step = $3::integer + 1, state = case when $3::integer + 1 >= $4::integer then 'done' else 'open' end,
    error = null, updated_at = now()
  where person_id = $1 and id = $2 and step = $3::integer and state = 'open'
  returning ${columns}`;

export async function advanceJob(
  query: Query,
  personId: string,
  id: string,
  step: number,
  steps: number,
): Promise<PurgeJob | null> {
  const [job] = await query<PurgeJob>(statement, [personId, id, step, steps]);

  return job ?? null;
}
