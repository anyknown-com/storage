import type { Store } from "../store";
import { columns, type StoredApp } from "./app";
import { openApp } from "./open-app";

const select = `select ${columns} from app where person_id = $1 and id = $2 and not purge_pending`;

export async function readApp(
  store: Store,
  personId: string,
  appId: string,
): Promise<StoredApp | null> {
  const [app] = await store.query<StoredApp>(select, [personId, appId]);

  return app ? openApp(store, personId, app) : null;
}
