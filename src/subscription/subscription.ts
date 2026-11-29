export type SubscriptionFilter = {
  sources?: string[];
  kinds?: string[];
  attributes?: Record<string, string>;
  topic?: string;
};

export type SubscriptionDelivery = "inject" | "spawn";

export type SubscriptionState = "on" | "off";

export type StoredSubscription = {
  id: string;
  owner: string;
  filter: SubscriptionFilter;
  delivery: SubscriptionDelivery;
  cursor: number;
  limit: number;
  state: SubscriptionState;
  revision: number;
  createdAt: Date;
  updatedAt: Date;
};

export type NewSubscription = { personId: string } & Pick<
  StoredSubscription,
  "id" | "owner" | "filter" | "delivery" | "limit"
>;

export const columns = `id, owner, filter, delivery, cursor::int as cursor, lim as "limit", state,
  revision, created_at as "createdAt", updated_at as "updatedAt"`;
