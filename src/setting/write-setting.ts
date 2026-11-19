import type { Json } from "../seal";
import type { Store } from "../store";
import { openSetting } from "./open-setting";
import type { SettingWrite, StoredSetting } from "./setting";

const insert = `insert into setting (person_id, name, value, version) values ($1, $2, $3::jsonb, 1)
  on conflict (person_id, name) do nothing
  returning version, value`;

const update = `update setting set value = $3::jsonb, version = version + 1, updated_at = now()
  where person_id = $1 and name = $2 and version = $4
  returning version, value`;

export async function writeSetting(
  store: Store,
  { personId, name, base, value }: SettingWrite,
): Promise<StoredSetting | null> {
  const sealed = JSON.stringify(await store.vault.seal(personId, value as Json));

  const [stored] =
    base === 0
      ? await store.query<StoredSetting>(insert, [personId, name, sealed])
      : await store.query<StoredSetting>(update, [personId, name, sealed, base]);

  return stored ? openSetting(store, personId, stored) : null;
}
