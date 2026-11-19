import type { Query } from "../../query";
import { recipientSql } from "../use/recipient-sql";
import type { PassGrant } from "./types";

const select = `select g.id, g.goal_id as "goalId", g.item_id as "itemId", g.revision, g.field,
    g.kind, g.recipient, g.unresolved, g.created_at as "createdAt",
    used.count as "useCount", used.last as "lastUsedAt"
  from pass_grant as g
  cross join lateral (
    select count(*)::integer as count, max(coalesce(u.ended_at, u.claimed_at)) as last
    from pass_use as u
    where u.person_id = g.person_id and u.goal_id = g.goal_id and u.item_id = g.item_id
      and u.revision = g.revision and u.field = g.field and u.kind = g.kind
      and ${recipientSql("u")} = g.recipient and u.created_at >= g.created_at
      and u.claimed_at is not null
      and coalesce(u.outcome ->> 'code' !~ '^(pass-|egress-)', true)
  ) as used
  where g.person_id = $1
  order by g.created_at desc`;

export function readPassGrants(query: Query, personId: string): Promise<PassGrant[]> {
  return query<PassGrant>(select, [personId]);
}
