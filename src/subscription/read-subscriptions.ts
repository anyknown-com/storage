import type { Store } from "../store";
import { openSubscription } from "./open-subscription";
import { columns, type StoredSubscription } from "./subscription";

const select = `select ${columns} from thread_subscription
  where person_id = $1 and owner = $2 and state = 'on'
  order by created_at, id`;

export async function readSubscriptions(
  store: Store,
  personId: string,
  owner: string,
): Promise<StoredSubscription[]> {
  const subscriptions = await store.query<StoredSubscription>(select, [personId, owner]);

  return Promise.all(
    subscriptions.map((subscription) => openSubscription(store, personId, subscription)),
  );
}
