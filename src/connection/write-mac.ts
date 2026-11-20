import type { Store } from "../store";
import { columns, type StoredConnection } from "./connection";

const update = `update connection set mac = $3, revision = gen_random_uuid()
  where person_id = $1 and provider = $2 and revision = $4
  returning ${columns}`;

export async function writeMac(
  { query }: Store,
  personId: string,
  provider: string,
  mac: boolean,
  base: string,
): Promise<StoredConnection | null> {
  const [stored] = await query<StoredConnection>(update, [personId, provider, mac, base]);

  return stored ?? null;
}
