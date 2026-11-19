import type { Query } from "../query";
import { columns, type AppEntry } from "./app";

const select = `select a.*, v.created_at as "versionAt"
  from (select ${columns} from app where person_id = $1 and not purge_pending) as a
  join app_version as v on v.app_id = a.id and v.version = a.version
  order by a."updatedAt" desc, a.id`;

export function readApps(query: Query, personId: string): Promise<AppEntry[]> {
  return query<AppEntry>(select, [personId]);
}
