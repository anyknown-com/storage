import type { Query } from "../../query";
import { keyParams } from "./key-params";
import type { PassGrantKey } from "./types";

const select = `select id, unresolved from pass_grant
  where person_id = $1 and goal_id = $2 and item_id = $3 and revision = $4 and field = $5
    and kind = $6 and recipient = $7::jsonb`;

export async function grantOf(
  query: Query,
  key: PassGrantKey,
): Promise<{ id: string; unresolved: boolean } | null> {
  const [grant] = await query<{ id: string; unresolved: boolean }>(select, keyParams(key));

  return grant ?? null;
}
