import type { StoredSecret } from "../../connection/connection";
import type { Store } from "../../store";

const select = `select hook_secret as secret, hook_iv as iv, hook_key_id as "keyId", revision
  from signal where person_id = $1 and id = $2 and hook_secret is not null`;

export async function readHookSecret(
  { query }: Store,
  personId: string,
  signalId: string,
): Promise<StoredSecret | null> {
  const [stored] = await query<StoredSecret>(select, [personId, signalId]);

  return stored ?? null;
}
