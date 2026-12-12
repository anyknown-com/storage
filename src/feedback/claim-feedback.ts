import type { Store } from "../store";
import { columns, type StoredFeedback } from "./feedback";
import { openFeedback } from "./open-feedback";

const update = `update feedback
  set state = case state when 'needs_mac_build' then 'building' else 'deploying' end,
    updated_at = now()
  where state in ('needs_mac_build', 'pushed')
  returning ${columns}`;

export async function claimFeedback(store: Store): Promise<StoredFeedback[]> {
  const stored = await store.query<StoredFeedback>(update);

  return Promise.all(stored.map((feedback) => openFeedback(store, feedback)));
}
