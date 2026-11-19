import type { Store } from "../store";
import type { StoredSecret } from "./connection";

const select = `select secret, iv, key_id as "keyId", revision from connection
  where person_id = $1 and provider = $2`;

export async function readSecret(
  { query }: Store,
  personId: string,
  provider: string,
): Promise<StoredSecret | null> {
  const [stored] = await query<StoredSecret>(select, [personId, provider]);

  return stored ?? null;
}
