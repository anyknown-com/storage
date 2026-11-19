import type { Json } from "../../seal";
import type { Store } from "../../store";
import { openUse } from "../use/open-use";
import { recipientOf } from "../use/recipient-of";
import type { PassUse } from "../use/types";
import { useColumns } from "../use/use-columns";

const select = `select ${useColumns("u")}, g.id as "grantId",
    coalesce(u.ended_at, u.claimed_at) as "usedAt"
  from pass_grant as g join pass_use as u
    on u.person_id = g.person_id and u.goal_id = g.goal_id and u.item_id = g.item_id
      and u.revision = g.revision and u.field = g.field and u.kind = g.kind
      and u.created_at >= g.created_at and u.claimed_at is not null
      and coalesce(u.outcome ->> 'code' !~ '^(pass-|egress-)', true)
  where g.person_id = $1`;

type GrantUse = PassUse & { grantId: string; usedAt: Date };

type GrantUseOpened = { grantId: string; usedAt: Date; recipient: Json };

export async function grantUsesOf(store: Store, personId: string): Promise<GrantUseOpened[]> {
  const uses = await store.query<GrantUse>(select, [personId]);

  const opened = async (use: GrantUse) => ({
    grantId: use.grantId,
    usedAt: use.usedAt,
    recipient: recipientOf(await openUse(store, use)) as Json,
  });

  return Promise.all(uses.map(opened));
}
