import type { Store } from "../store";
import type { DeviceRow } from "./device";

const insert = `insert into device (person_id, id, name, platform, exec, secret_hash)
  values ($1, gen_random_uuid(), $2, $3, $4, $5)
  returning id`;

export async function insertDevice(
  { query, vault }: Store,
  { personId, name, platform, exec, secretHash }: DeviceRow,
): Promise<string> {
  const sealed = await vault.seal(personId, name);
  const params = [personId, sealed, platform, exec, secretHash];
  const [{ id }] = await query<{ id: string }>(insert, params);

  return id;
}
