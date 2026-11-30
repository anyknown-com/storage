import type { Store } from "../store";
import { openSubscription } from "./open-subscription";
import { columns, type StoredSubscription } from "./subscription";

const select = `select ${columns} from thread_subscription
  where person_id = $1 and state = 'on'
  order by created_at, id`;

export async function readLiveSubscriptions(
  store: Store,
  personId: string,
): Promise<StoredSubscription[]> {
  const subscriptions = await store.query<StoredSubscription>(select, [personId]);

  return Promise.all(
    subscriptions.map((subscription) => openSubscription(store, personId, subscription)),
  );
}
