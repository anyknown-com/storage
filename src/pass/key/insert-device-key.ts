import type { Query } from "../../query";
import type { NewDeviceKey } from "./types";

const insert = `with opened as (select pass_person_open($1))
  insert into pass_device_key (person_id, key_id, public_key, name)
  select $1, $2, $3, $4 from opened
  on conflict (person_id, key_id) do nothing
  returning key_id`;

export async function insertDeviceKey(query: Query, key: NewDeviceKey): Promise<boolean> {
  const inserted = await query(insert, [key.personId, key.keyId, key.publicKey, key.name]);

  return inserted.length > 0;
}
