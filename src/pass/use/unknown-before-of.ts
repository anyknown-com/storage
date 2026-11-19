import { sameJson } from "../../signal/report/same-json";
import type { Store } from "../../store";
import { targetOf } from "./target-of";
import type { PassUse } from "./types";

const select = `select u.kind, u.arguments as "later", earlier.arguments as "earlier",
    earlier.ended_at as "endedAt"
  from pass_use as u join pass_use as earlier
    on earlier.person_id = u.person_id and earlier.item_id = u.item_id
      and earlier.field = u.field and earlier.kind = u.kind and earlier.state = 'unknown'
      and earlier.action_id <> u.action_id and earlier.ended_at is not null
  where u.person_id = $1 and u.action_id = $2`;

type Earlier = Pick<PassUse, "kind"> & { later: string; earlier: string; endedAt: Date };

export async function unknownBeforeOf(
  { query, vault }: Store,
  personId: string,
  actionId: string,
): Promise<string | null> {
  const rows = await query<Earlier>(select, [personId, actionId]);

  const targetIn = async (kind: PassUse["kind"], token: string) =>
    targetOf({ kind, arguments: (await vault.open(personId, token)) as PassUse["arguments"] });

  const ends: number[] = [];

  for (const { kind, later, earlier, endedAt } of rows) {
    if (sameJson(await targetIn(kind, earlier), await targetIn(kind, later)))
      ends.push(endedAt.getTime());
  }

  return ends.length ? new Date(Math.max(...ends)).toISOString() : null;
}
