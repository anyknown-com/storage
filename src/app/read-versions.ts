import type { Query } from "../query";
import type { AppVersion } from "./app";

const select = `select version, manifest, note, restored_from as "restoredFrom", run_id as "runId",
  model, created_at as "createdAt"
  from app_version where app_id = $1
  order by version desc`;

export function readVersions(query: Query, appId: string): Promise<AppVersion[]> {
  return query<AppVersion>(select, [appId]);
}
