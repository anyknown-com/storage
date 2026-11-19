import type { Store } from "../../store";
import { openApp } from "../open-app";
import type { TakenDownApp } from "./types";

const statement = `update app
  set taken_down_at = coalesce(taken_down_at, now()),
    taken_down_reason = coalesce(taken_down_reason, $2)
  where id = $1 and not purge_pending
  returning id, person_id as "personId", slug, title, taken_down_at as "takenDownAt"`;

export async function takeDownApp(
  store: Store,
  appId: string,
  reason: string,
): Promise<TakenDownApp | null> {
  const [app] = await store.query<TakenDownApp>(statement, [appId, reason]);

  return app ? openApp(store, app.personId, app) : null;
}
