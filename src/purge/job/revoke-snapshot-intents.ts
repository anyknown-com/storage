import type { Query } from "../../query";
import type { RevokedUpload } from "./purge-job";

// The intents leave pending_bytes, so no stage can take them, and their upload ids move into the
// open job in the same statement, kept until each abort is confirmed.
const statement = `with revoked as (
    delete from pending_bytes
    where person_id = $1 and starts_with(key, $1::text || '/search/')
      and exists (select from purge_job where person_id = $1 and id = $2 and state = 'open')
    returning key, upload_id
  )
  update purge_job set inventory = jsonb_set(inventory, '{revokedUploads}',
    coalesce(inventory->'revokedUploads', '[]') || coalesce((
      select jsonb_agg(jsonb_build_object('key', key, 'uploadId', upload_id) order by key)
      from revoked where upload_id is not null
    ), '[]'))
  where person_id = $1 and id = $2 and state = 'open'
  returning inventory->'revokedUploads' as uploads`;

export async function revokeSnapshotIntents(
  query: Query,
  personId: string,
  jobId: string,
): Promise<RevokedUpload[]> {
  const [job] = await query<{ uploads: RevokedUpload[] }>(statement, [personId, jobId]);

  return job?.uploads ?? [];
}
