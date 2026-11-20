import type { Store } from "../store";
import { columns, type ConnectionRow, type StoredConnection } from "./connection";
import { rowParams } from "./row-params";

const insert = `insert into connection
  (person_id, provider, method, secret, iv, key_id, hint, state, models, checked_at, cloud, mac,
    revision)
  values ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, coalesce($11::boolean, true),
    coalesce($12::boolean, false), gen_random_uuid())
  on conflict (person_id, provider) do nothing
  returning ${columns}`;

export async function insertConnection(
  { query }: Store,
  row: ConnectionRow,
): Promise<StoredConnection | null> {
  const [stored] = await query<StoredConnection>(insert, rowParams(row));

  return stored ?? null;
}
