import { sameJson } from "../../signal/report/same-json";
import type { Store } from "../../store";
import { grantUsesOf } from "./grant-uses-of";
import type { PassGrant } from "./types";

const select = `select g.id, g.goal_id as "goalId", g.item_id as "itemId", g.revision, g.field,
    g.kind, g.recipient, g.unresolved, g.created_at as "createdAt"
  from pass_grant as g
  where g.person_id = $1
  order by g.created_at desc`;

type Stored = Omit<PassGrant, "useCount" | "lastUsedAt">;

export async function readPassGrants(store: Store, personId: string): Promise<PassGrant[]> {
  const grants = await store.query<Stored>(select, [personId]);
  const uses = await grantUsesOf(store, personId);

  const usedOf = async (grant: Stored): Promise<PassGrant> => {
    const recipient = await store.vault.open(personId, grant.recipient as string);

    const used = uses
      .filter((use) => use.grantId === grant.id && sameJson(use.recipient, recipient))
      .map(({ usedAt }) => usedAt.getTime());

    return {
      ...grant,
      recipient,
      useCount: used.length,
      lastUsedAt: used.length ? new Date(Math.max(...used)) : null,
    };
  };

  return Promise.all(grants.map(usedOf));
}
