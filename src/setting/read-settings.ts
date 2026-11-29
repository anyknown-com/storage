import type { Store } from "../store";
import { openSetting } from "./open-setting";
import type { StoredSetting } from "./setting";

const select = `select name, version, value from setting where person_id = $1 and name not like 'view:%'`;

export async function readSettings(
  store: Store,
  personId: string,
): Promise<Record<string, StoredSetting>> {
  const rows = await store.query<StoredSetting & { name: string }>(select, [personId]);

  return Object.fromEntries(
    await Promise.all(
      rows.map(async ({ name, ...stored }) => [name, await openSetting(store, personId, stored)]),
    ),
  );
}
