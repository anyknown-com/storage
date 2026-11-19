import type { Query } from "../../query";
import type { PassGrant } from "./types";

const select = `select id, goal_id as "goalId", item_id as "itemId", revision, field, kind, recipient,
    unresolved, created_at as "createdAt"
  from pass_grant where person_id = $1
  order by created_at desc`;

export function readPassGrants(query: Query, personId: string): Promise<PassGrant[]> {
  return query<PassGrant>(select, [personId]);
}
