import type { Query } from "../../query";
import { columns, type PurgeJob } from "./purge-job";

export type OpenJobsFilter = { personId?: string; before?: Date };

// personId: one person's jobs for its alarm; before: jobs untouched since then, for the re-drive
const select = `select ${columns} from purge_job
  where state = 'open' and ($1::uuid is null or person_id = $1::uuid)
    and ($2::timestamptz is null or updated_at < $2::timestamptz)
  order by created_at, id`;

export function readOpenJobs(query: Query, filter: OpenJobsFilter = {}): Promise<PurgeJob[]> {
  return query<PurgeJob>(select, [filter.personId ?? null, filter.before ?? null]);
}
