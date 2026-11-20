import type { Store } from "../store";
import { columns, type ConnectionRow, type StoredConnection } from "./connection";
import { rowParams } from "./row-params";

const update = `update connection set method = $3, secret = $4, iv = $5, key_id = $6, hint = $7,
    state = $8, models = $9::jsonb, checked_at = $10, cloud = coalesce($11::boolean, cloud),
    mac = coalesce($12::boolean, mac), revision = gen_random_uuid()
  where person_id = $1 and provider = $2 and revision = $13
  returning ${columns}`;

export async function replaceConnection(
  { query }: Store,
  row: ConnectionRow,
  base: string,
): Promise<StoredConnection | null> {
  const [stored] = await query<StoredConnection>(update, [...rowParams(row), base]);

  return stored ?? null;
}
