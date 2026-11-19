import type { Store } from "../store";
import { columns, type Sealed, type StoredConnection } from "./connection";

const update = `update connection set secret = $3, iv = $4, key_id = $5, revision = gen_random_uuid()
  where person_id = $1 and provider = $2 and revision = $6
  returning ${columns}`;

export async function resealConnection(
  { query }: Store,
  personId: string,
  provider: string,
  { secret, iv, keyId }: Sealed,
  base: string,
): Promise<StoredConnection | null> {
  const [stored] = await query<StoredConnection>(update, [
    personId,
    provider,
    secret,
    iv,
    keyId,
    base,
  ]);

  return stored ?? null;
}
