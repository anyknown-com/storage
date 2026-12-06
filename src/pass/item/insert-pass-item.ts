import type { Query } from "../../query";
import type { NewPassItem } from "./types";
import { valueParams } from "./value-params";

const insert = `with opened as (select pass_person_open($1)),
  item as (
    insert into pass_item (person_id, id, revision, key_id, iv, card, name_key, ai_login_policy)
    select $1, $2, 1, $3, $4, $5, $10, $11 from opened
    on conflict (person_id, name_key) do nothing
    returning person_id, id
  ),
  stored as (
    insert into pass_value (person_id, item_id, field, key_id, iv, sealed)
    select i.person_id, i.id, v.field, v.key_id, v.iv, v.sealed
    from item as i
    cross join unnest($6::text[], $7::text[], $8::bytea[], $9::bytea[]) as v(field, key_id, iv, sealed)
  )
  select 1 from item`;

export async function insertPassItem(
  query: Query,
  item: NewPassItem,
): Promise<{ revision: 1 } | "name-taken"> {
  const inserted = await query(insert, [
    item.personId,
    item.itemId,
    item.card.keyId,
    item.card.iv,
    item.card.sealed,
    ...valueParams(item.values),
    item.nameKey,
    item.aiLoginPolicy ?? "self_only",
  ]);

  return inserted.length > 0 ? { revision: 1 } : "name-taken";
}
