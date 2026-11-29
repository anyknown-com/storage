import type { Json } from "../seal";
import { json } from "../signal/fire/json";
import type { Store } from "../store";
import { openSubscription } from "./open-subscription";
import { columns, type NewSubscription, type StoredSubscription } from "./subscription";

// the cursor starts at seq_floor, so a new subscription never waits on an event from before it
const insert = `insert into thread_subscription
    (person_id, id, owner, filter, delivery, cursor, lim, state)
  select $1, $2, $3, $4::jsonb, $5, p.seq_floor, $6, 'on'
  from person as p
  where p.id = $1 and p.deleting_at is null
  on conflict (person_id, id) do nothing
  returning ${columns}`;

export async function subscribe(
  store: Store,
  subscription: NewSubscription,
): Promise<StoredSubscription | null> {
  const { personId, id, owner, filter, delivery, limit } = subscription;

  const sealed = await store.vault.seal(personId, filter as Json);

  const [stored] = await store.query<StoredSubscription>(insert, [
    personId,
    id,
    owner,
    json(sealed),
    delivery,
    limit,
  ]);

  return stored ? openSubscription(store, personId, stored) : null;
}
