import type { Query } from "../../query";

const remove = `with opened as (select pass_person_open($1))
  delete from pass_device_key using opened where person_id = $1 and key_id = $2
  returning key_id`;

export async function deleteDeviceKey(
  query: Query,
  personId: string,
  keyId: string,
): Promise<boolean> {
  const removed = await query(remove, [personId, keyId]);

  return removed.length > 0;
}
