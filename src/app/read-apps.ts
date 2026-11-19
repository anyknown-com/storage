import type { Store } from "../store";
import { columns, type AppEntry } from "./app";
import { openApp } from "./open-app";

const select = `select a.*, v.created_at as "versionAt"
  from (select ${columns} from app where person_id = $1 and not purge_pending) as a
  join app_version as v on v.app_id = a.id and v.version = a.version
  order by a."updatedAt" desc, a.id`;

export async function readApps(store: Store, personId: string): Promise<AppEntry[]> {
  const apps = await store.query<AppEntry>(select, [personId]);

  return Promise.all(apps.map((app) => openApp(store, personId, app)));
}
