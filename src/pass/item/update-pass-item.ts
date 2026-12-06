import type { Query } from "../../query";
import type { PassItemChange } from "./types";
import { nameTaken } from "./name-taken";
import { valueParams } from "./value-params";

const update = `with opened as (select pass_person_open($1)),
  moved as (
    update pass_item set revision = revision + 1, key_id = $4, iv = $5, card = $6,
      name_key = $11, ai_login_policy = coalesce($12, ai_login_policy)
    from opened
    where person_id = $1 and id = $2 and revision = $3
    returning id, revision
  ),
  removed as (
    delete from pass_value
    where person_id = $1 and item_id = (select id from moved) and field <> all($7::text[])
  ),
  stored as (
    insert into pass_value (person_id, item_id, field, key_id, iv, sealed)
    select $1, m.id, v.field, v.key_id, v.iv, v.sealed
    from moved as m
    cross join unnest($7::text[], $8::text[], $9::bytea[], $10::bytea[]) as v(field, key_id, iv, sealed)
    on conflict (person_id, item_id, field)
      do update set key_id = excluded.key_id, iv = excluded.iv, sealed = excluded.sealed
  )
  select revision from moved`;

export async function updatePassItem(
  query: Query,
  change: PassItemChange,
): Promise<{ revision: number } | "stale" | "name-taken"> {
  const params = [
    change.personId,
    change.itemId,
    change.fromRevision,
    change.card.keyId,
    change.card.iv,
    change.card.sealed,
    ...valueParams(change.values),
    change.nameKey,
    change.aiLoginPolicy ?? null,
  ];

  try {
    const [moved] = await query<{ revision: number }>(update, params);

    return moved ?? "stale";
  } catch (error) {
    if (nameTaken(error)) return "name-taken";

    throw error;
  }
}
