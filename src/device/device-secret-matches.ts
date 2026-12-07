import type { Query } from "../query";

const select = `select 1 from device where person_id = $1 and id = $2 and secret_hash = $3`;

export async function deviceSecretMatches(
  query: Query,
  personId: string,
  deviceId: string,
  secretHash: string,
): Promise<boolean> {
  const rows = await query(select, [personId, deviceId, secretHash]);

  return rows.length > 0;
}
