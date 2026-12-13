import type { Store } from "../store";
import type { AppState, AppViewerState } from "./app";

import {
  lineage,
  sharedFix,
  workingFix,
  workingLineage,
  workingResolved,
} from "./comment/delivery";

type JsonState = Omit<AppState, "viewers"> & {
  viewers: (Omit<AppViewerState, "seenAt"> & { seenAt: string | null })[];
};

const select = `with ${lineage("$2")}, ${workingLineage("$2")}
  select a.id, a.visibility, a.version, a.shared_version as "sharedVersion",
    coalesce((select jsonb_agg(jsonb_build_object('email', w.email, 'seenAt', w.seen_at,
        'signedIn', exists (select 1 from person as p where lower(p.email) = w.email))
        order by w.added_at, w.email)
      from app_viewer as w where w.app_id = a.id), '[]') as viewers,
    coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'resolved', ${workingResolved},
        'fixedInVersion', coalesce(${workingFix}, c.fixed_in_version),
        'delivered', ${sharedFix} is not null)
        order by c.created_at, c.id)
      from app_comment as c where c.app_id = a.id), '[]') as comments
  from app as a where a.person_id = $1 and a.id = $2 and not a.purge_pending`;

export async function readAppState(
  store: Store,
  personId: string,
  appId: string,
): Promise<AppState | null> {
  const [state] = await store.query<JsonState>(select, [personId, appId]);

  if (!state) return null;

  return {
    ...state,
    viewers: state.viewers.map((viewer) => ({
      ...viewer,
      seenAt: viewer.seenAt === null ? null : new Date(viewer.seenAt),
    })),
  };
}
