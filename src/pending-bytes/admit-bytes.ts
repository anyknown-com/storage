import type { Query } from "../query";
import type { BytesReservation } from "./pending-bytes";

// Stored bytes = files + app blobs (one per app and hash) + workspace backups + other pending keys;
// the same key admitted again replaces its pending row.
const statement = `with blobs as (
    select distinct v.app_id, f->>'sha256' as sha256, (f->>'size')::bigint as size
    from app a
    join app_version v on v.app_id = a.id
    cross join jsonb_array_elements(v.manifest->'files') as f
    where a.person_id = $1
  ),
  stored as (
    select (select coalesce(sum(size), 0) from file where person_id = $1)
      + (select coalesce(sum(size), 0) from blobs)
      + (select coalesce(sum(bytes), 0) from workspace where person_id = $1)
      + (select coalesce(sum(bytes), 0) from pending_bytes where person_id = $1 and key <> $2)
      as bytes
  )
  insert into pending_bytes (person_id, key, bytes)
  select p.id, $2, $3::bigint from person p, stored
  where p.id = $1 and p.deleting_at is null and stored.bytes + $3::bigint <= $4::bigint
  on conflict (person_id, key) do update set bytes = excluded.bytes, made_at = now()
  returning key`;

export async function admitBytes(
  query: Query,
  personId: string,
  key: string,
  bytes: number,
  cap: number,
): Promise<BytesReservation | null> {
  const [row] = await query<{ key: string }>(statement, [personId, key, bytes, cap]);

  return row ? { personId, key, bytes } : null;
}
