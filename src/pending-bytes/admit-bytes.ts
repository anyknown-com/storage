import type { Query } from "../query";
import type { BytesReservation } from "./pending-bytes";
import { storedBytes } from "./stored-bytes";

const statement = `with ${storedBytes},
  pending as (
    select coalesce(sum(bytes), 0) as bytes from pending_bytes where person_id = $1 and key <> $2
  )
  insert into pending_bytes (person_id, key, bytes)
  select p.id, $2, $3::bigint from person p, stored, pending
  where p.id = $1 and p.deleting_at is null and stored.bytes + pending.bytes + $3::bigint <= $4::bigint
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
