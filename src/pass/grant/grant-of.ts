import type { Json } from "../../seal";
import { sameJson } from "../../signal/report/same-json";
import type { Store } from "../../store";
import { keyParams } from "./key-params";
import type { PassGrantKey } from "./types";

const select = `select id, unresolved, recipient from pass_grant
  where person_id = $1 and goal_id = $2 and item_id = $3 and revision = $4 and field = $5
    and kind = $6`;

type Stored = { id: string; unresolved: boolean; recipient: string };

export async function grantOf(
  { query, vault }: Store,
  key: PassGrantKey,
): Promise<{ id: string; unresolved: boolean } | null> {
  for (const { id, unresolved, recipient } of await query<Stored>(select, keyParams(key))) {
    if (sameJson((await vault.open(key.personId, recipient)) as Json, key.recipient))
      return { id, unresolved };
  }

  return null;
}
