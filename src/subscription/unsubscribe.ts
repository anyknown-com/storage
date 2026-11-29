import type { Store } from "../store";
import type { SubscriptionKey } from "./deliver";

// state off stops every later deliver, which matches only state = 'on'
const stop = `update thread_subscription
  set state = 'off', revision = revision + 1, updated_at = now()
  where person_id = $1 and id = $2 and state = 'on'
  returning id`;

export async function unsubscribe({ query }: Store, key: SubscriptionKey): Promise<boolean> {
  const stopped = await query(stop, [key.personId, key.id]);

  return stopped.length > 0;
}
