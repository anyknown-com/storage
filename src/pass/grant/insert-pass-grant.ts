import type { Json } from "../../seal";
import type { Store } from "../../store";
import { grantOf } from "./grant-of";
import { keyParams } from "./key-params";
import type { PassGrantKey } from "./types";

const statement = `with opened as (select pass_person_open($1))
  insert into pass_grant (person_id, goal_id, item_id, revision, field, kind, recipient)
  select $1, $2, $3, $4, $5, $6, $7::jsonb from opened
  returning id`;

export async function insertPassGrant(store: Store, key: PassGrantKey): Promise<{ id: string }> {
  const stored = await grantOf(store, key);

  if (stored) return { id: stored.id };

  const recipient = JSON.stringify(await store.vault.seal(key.personId, key.recipient as Json));
  const [grant] = await store.query<{ id: string }>(statement, [...keyParams(key), recipient]);

  return grant;
}
