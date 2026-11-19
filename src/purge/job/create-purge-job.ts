import type { Query } from "../../query";
import { columns, type NewPurgeJob, type PurgeJob } from "./purge-job";

// what names the target's table for a file, memory, signal or app job
const mark = (table: string) => `update ${table} set purge_pending = true
    where $3 = '${table}' and person_id = $1 and id = $4::uuid and exists (select 1 from inserted)`;

// A known id changes nothing and returns the first job. The target is marked in the same
// statement: purge_pending on its row (on every version of a memory), or deleting_at on the
// person for an account job.
const statement = `with recursive inserted as (
    insert into purge_job (person_id, id, what, target, inventory)
    values ($1, $2, $3, $4::text, $5::jsonb)
    on conflict (person_id, id) do nothing
    returning *
  ),
  file_marked as (${mark("file")}),
  memory_versions as (
    select id, replaces from memory where $3 = 'memory' and person_id = $1 and id = $4::uuid
    union
    select m.id, m.replaces from memory as m join memory_versions as v
      on m.id = v.replaces or m.replaces = v.id
    where m.person_id = $1
  ),
  memory_marked as (
    update memory set purge_pending = true
    where person_id = $1 and id in (select id from memory_versions) and exists (select 1 from inserted)
  ),
  signal_marked as (${mark("signal")}),
  app_marked as (${mark("app")}),
  person_marked as (
    update person set deleting_at = coalesce(deleting_at, now())
    where $3 = 'account' and id = $1 and exists (select 1 from inserted)
  )
  select ${columns} from inserted
  union all
  select ${columns} from purge_job
  where person_id = $1 and id = $2 and not exists (select 1 from inserted)`;

export async function createPurgeJob(query: Query, job: NewPurgeJob): Promise<PurgeJob> {
  const params = [job.personId, job.id, job.what, job.target, JSON.stringify(job.inventory)];
  const [stored] = await query<PurgeJob>(statement, params);

  return stored;
}
