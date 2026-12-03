import type { Query } from "../../query";
import { columns, type NewPurgeJob, type PurgeJob, purgeJobFormat } from "./purge-job";

// what names the target's table for a memory, signal or app job
const mark = (table: string) => `update ${table} set purge_pending = true
    where $3 = '${table}' and person_id = $1 and id = $4::uuid and exists (select 1 from inserted)`;

// A known id changes nothing and returns the first job. The target is marked in the same
// statement: purge_pending on its row (on every version of a memory), or deleting_at on the
// person for an account job. The epoch bump erases every archive header of the older epochs. An app job freezes its feedback rows and their files here, once,
// and a memory job the ids of every version.
const statement = `with recursive feedback as (
    select id, seq from thread
    where $3 = 'app' and person_id = $1 and kind = 'input' and body->'app'->>'appId' = $4::text
      and seq not in (select from_seq from memory where person_id = $1 and from_seq is not null)
  ),
  attached as (
    select id, key from file where person_id = $1 and input_seq in (select seq from feedback)
  ),
  memory_versions as (
    select id, replaces from memory where $3 = 'memory' and person_id = $1 and id = $4::uuid
    union
    select m.id, m.replaces from memory as m join memory_versions as v
      on m.id = v.replaces or m.replaces = v.id
    where m.person_id = $1
  ),
  inserted as (
    insert into purge_job (person_id, id, what, target, inventory)
    values ($1, $2, $3, $4::text, $5::jsonb || jsonb_build_object(
      'format', ${purgeJobFormat},
      'keys', ($5::jsonb->'keys')
        || coalesce((select jsonb_agg(key order by key) from attached where key is not null), '[]'),
      'frozenRows', coalesce(
        (select jsonb_agg(jsonb_build_object('id', id, 'seq', seq) order by seq) from feedback), '[]'),
      'frozenFileIds', coalesce((select jsonb_agg(id order by id) from attached), '[]'),
      'frozenMemoryIds', coalesce((select jsonb_agg(id order by id) from memory_versions), '[]'),
      'revokedUploads', '[]'::jsonb
    ))
    on conflict (person_id, id) do nothing
    returning *
  ),
  file_marked as (
    update file set purge_pending = true
    where person_id = $1 and exists (select 1 from inserted)
      and (($3 = 'file' and id = $4::uuid) or id in (select id from attached))
  ),
  memory_marked as (
    update memory set purge_pending = true
    where person_id = $1 and id in (select id from memory_versions) and exists (select 1 from inserted)
  ),
  signal_marked as (${mark("signal")}),
  app_marked as (${mark("app")}),
  person_marked as (
    update person set purge_epoch = purge_epoch + 1,
      deleting_at = case when $3 = 'account' then coalesce(deleting_at, now()) else deleting_at end
    where id = $1 and exists (select 1 from inserted)
  ),
  archive_erased as (
    delete from history_archive where person_id = $1 and exists (select 1 from inserted)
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
