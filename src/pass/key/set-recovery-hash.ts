import type { Query } from "../../query";

const upsert = `with opened as (select pass_person_open($1))
  insert into pass_recovery (person_id, code_hash)
  select $1, $2 from opened
  on conflict (person_id) do update set code_hash = excluded.code_hash, made_at = now()`;

export async function setRecoveryHash(
  query: Query,
  personId: string,
  hash: Uint8Array,
): Promise<void> {
  await query(upsert, [personId, hash]);
}
