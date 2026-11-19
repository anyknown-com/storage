import type { Store } from "../../store";
import type { AppViewerState } from "../app";

const select = `select w.email, w.seen_at as "seenAt",
    exists (select 1 from person as p where lower(p.email) = w.email) as "signedIn"
  from app_viewer as w
  where w.app_id = $1 and exists (select 1 from app where id = $1 and not purge_pending)
  order by w.added_at, w.email`;

export function readViewers(store: Store, appId: string): Promise<AppViewerState[]> {
  return store.query<AppViewerState>(select, [appId]);
}
