import type { Store } from "../store";
import { columns, type StoredFeedback } from "./feedback";
import { openFeedback } from "./open-feedback";

const update = `update feedback
  set state = case state when 'pushed' then 'deploying' else 'building' end,
    updated_at = now()
  where state in ('needs_mac_build', 'pushed')
    or (state = 'building' and updated_at < now() - interval '60 minutes')
  returning ${columns}`;

export async function claimFeedback(store: Store): Promise<StoredFeedback[]> {
  const stored = await store.query<StoredFeedback>(update);

  return Promise.all(stored.map((feedback) => openFeedback(store, feedback)));
}
