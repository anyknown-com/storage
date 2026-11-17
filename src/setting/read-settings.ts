import type { Query } from "../query";
import type { StoredSetting } from "./setting";

const select = `select name, version, value from setting where person_id = $1`;

export async function readSettings(
  query: Query,
  personId: string,
): Promise<Record<string, StoredSetting>> {
  const rows = await query<StoredSetting & { name: string }>(select, [personId]);

  return Object.fromEntries(rows.map(({ name, ...stored }) => [name, stored]));
}
