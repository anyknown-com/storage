import { json, rowOf, type JsonRow } from "../signal/fire/json";
import type { Store } from "../store";
import { openRow } from "../thread/open-row";
import { columns as rowColumns, type ThreadRow } from "../thread/row";
import { sealBody } from "../thread/seal-body";

export type SubscriptionKey = { personId: string; id: string };

// id is the deterministic delivery uuid, so a second write of one delivery stores nothing
export type Delivery = { id: string; seqs: number[]; more: boolean; memoryId?: string };

export type Delivered = { cursor: number; delivery: ThreadRow | null };

type Written = { cursor: number; delivery: JsonRow | null };

// a host that read from a cursor someone already moved writes nothing; it reads again
const statement = `with target as (
    select id from thread_subscription
    where person_id = $1 and id = $2 and state = 'on' and cursor = $3::bigint
      and exists (select 1 from person where id = $1 and deleting_at is null)
  ),
  inserted as (
    insert into thread (person_id, seq, id, kind, body)
    select $1, thread_next_seq($1), $5::uuid, 'delivery',
      $6::jsonb || jsonb_build_object('subscriptionId', t.id)
    from target as t
    where $5::uuid is not null
      and not exists (select 1 from thread where person_id = $1 and id = $5::uuid)
    on conflict (person_id, id) do nothing
    returning ${rowColumns}
  ),
  updated as (
    update thread_subscription set cursor = $4::bigint, updated_at = now()
    where person_id = $1 and id in (select id from target)
    returning cursor::int as cursor
  )
  select u.cursor, (select to_jsonb(i) from inserted as i) as delivery from updated as u`;

export async function deliver(
  store: Store,
  key: SubscriptionKey,
  expected: number,
  next: number,
  delivery: Delivery | null,
): Promise<Delivered | null> {
  const { personId } = key;

  const body =
    delivery &&
    (await sealBody(store, personId, "delivery", {
      deliveryId: delivery.id,
      seqs: delivery.seqs,
      more: delivery.more,
      ...(delivery.memoryId && { memoryId: delivery.memoryId }),
    }));

  const params = [personId, key.id, expected, next, delivery?.id ?? null, json(body)];

  const [written] = await store.query<Written>(statement, params);

  if (!written) return null;

  return {
    cursor: written.cursor,
    delivery: written.delivery && (await openRow(store, personId, rowOf(written.delivery))),
  };
}
