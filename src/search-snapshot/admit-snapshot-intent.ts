import type { Query } from "../query";

// The export's gate is checked again here, under a share lock on the person, so an export that
// read it before a fence gets no intent once that fence has run.
const statement = `with gate as (
    select id from person
    where id = $1 and deleting_at is null and purge_epoch = $4
      and not exists (select from purge_job where person_id = $1 and state = 'open')
    for share
  )
  insert into pending_bytes (person_id, key, bytes)
  select id, $2, $3::bigint from gate
  on conflict (person_id, key) do update set bytes = excluded.bytes, made_at = now()
  returning key`;

export async function admitSnapshotIntent(
  query: Query,
  personId: string,
  key: string,
  bytes: number,
  purgeEpoch: number,
): Promise<"admitted" | "gate-closed"> {
  const admitted = await query(statement, [personId, key, bytes, purgeEpoch]);

  return admitted.length > 0 ? "admitted" : "gate-closed";
}
