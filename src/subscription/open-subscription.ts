import type { Store } from "../store";
import type { StoredSubscription, SubscriptionFilter } from "./subscription";

export async function openSubscription(
  { vault }: Store,
  personId: string,
  subscription: StoredSubscription,
): Promise<StoredSubscription> {
  const filter = await vault.open(personId, subscription.filter as unknown as string);

  return { ...subscription, filter: filter as SubscriptionFilter };
}
