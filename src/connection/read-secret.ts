import type { Store } from "../store";
import type { ConnectionSecret } from "./connection";

const select = `select secret, iv, key_id as "keyId", revision from connection
  where person_id = $1 and provider = $2`;

export async function readSecret(
  { query }: Store,
  personId: string,
  provider: string,
): Promise<ConnectionSecret | null> {
  const [stored] = await query<ConnectionSecret>(select, [personId, provider]);

  return stored ?? null;
}
