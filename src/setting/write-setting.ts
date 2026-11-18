import type { Query } from "../query";
import type { SettingWrite, StoredSetting } from "./setting";

const insert = `insert into setting (person_id, name, value, version) values ($1, $2, $3::jsonb, 1)
  on conflict (person_id, name) do nothing
  returning version, value`;

const update = `update setting set value = $3::jsonb, version = version + 1, updated_at = now()
  where person_id = $1 and name = $2 and version = $4
  returning version, value`;

export async function writeSetting(
  query: Query,
  { personId, name, base, value }: SettingWrite,
): Promise<StoredSetting | null> {
  const [stored] =
    base === 0
      ? await query<StoredSetting>(insert, [personId, name, JSON.stringify(value)])
      : await query<StoredSetting>(update, [personId, name, JSON.stringify(value), base]);

  return stored ?? null;
}
