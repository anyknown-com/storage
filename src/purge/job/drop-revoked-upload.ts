import type { Query } from "../../query";

const statement = `update purge_job set inventory = jsonb_set(inventory, '{revokedUploads}', coalesce((
    select jsonb_agg(u) from jsonb_array_elements(inventory->'revokedUploads') as u
    where u->>'uploadId' <> $3
  ), '[]'))
  where person_id = $1 and id = $2`;

export async function dropRevokedUpload(
  query: Query,
  personId: string,
  jobId: string,
  uploadId: string,
): Promise<void> {
  await query(statement, [personId, jobId, uploadId]);
}
