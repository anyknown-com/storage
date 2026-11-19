import type { Query } from "../../query";
import { keyParams } from "./key-params";
import type { PassGrantKey } from "./types";

const statement = `with opened as (select pass_person_open($1))
  insert into pass_grant (person_id, goal_id, item_id, revision, field, kind, recipient)
  select $1, $2, $3, $4, $5, $6, $7::jsonb from opened
  on conflict (person_id, goal_id, item_id, revision, field, kind, recipient)
  do update set unresolved = pass_grant.unresolved
  returning id`;

export async function insertPassGrant(query: Query, key: PassGrantKey): Promise<{ id: string }> {
  const [grant] = await query<{ id: string }>(statement, keyParams(key));

  return grant;
}
