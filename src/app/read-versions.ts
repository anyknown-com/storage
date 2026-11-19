import type { Store } from "../store";
import type { AppVersion } from "./app";
import { openVersion } from "./open-version";

const select = `select v.version, v.manifest, v.note, v.restored_from as "restoredFrom",
    v.run_id as "runId", v.model, v.created_at as "createdAt", a.person_id as "ownerId"
  from app_version as v join app as a on a.id = v.app_id
  where v.app_id = $1 and not a.purge_pending
  order by v.version desc`;

export async function readVersions(store: Store, appId: string): Promise<AppVersion[]> {
  const versions = await store.query<AppVersion & { ownerId: string }>(select, [appId]);

  return Promise.all(
    versions.map(({ ownerId, ...version }) => openVersion(store, ownerId, version)),
  );
}
