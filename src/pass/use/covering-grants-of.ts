import type { Json } from "../../seal";
import { sameJson } from "../../signal/report/same-json";
import type { Store } from "../../store";
import { openUse } from "./open-use";
import { recipientOf } from "./recipient-of";
import type { PassUse } from "./types";
import { useColumns } from "./use-columns";

const select = `select ${useColumns("u")}, g.id as "grantId", g.recipient as "grantRecipient"
  from pass_use as u join pass_grant as g
    on g.person_id = u.person_id and g.goal_id = u.goal_id and g.item_id = u.item_id
    and g.revision = u.revision and g.field = u.field and g.kind = u.kind
  where u.person_id = $1 and u.goal_id = $2 and u.action_id = $3`;

type Candidate = PassUse & { grantId: string; grantRecipient: string };

export async function coveringGrantsOf(
  store: Store,
  personId: string,
  goalId: string,
  actionId: string,
): Promise<string[]> {
  const candidates = await store.query<Candidate>(select, [personId, goalId, actionId]);
  const [first] = candidates;
  const recipient = first ? recipientOf(await openUse(store, first)) : null;

  if (recipient === null) return [];

  const covers = async ({ grantRecipient }: Candidate) =>
    sameJson((await store.vault.open(personId, grantRecipient)) as Json, recipient);

  const covered = await Promise.all(candidates.map(covers));

  return candidates.filter((_, index) => covered[index]).map(({ grantId }) => grantId);
}
