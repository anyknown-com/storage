import { clearPathsOf, type Json, sealInventory, sealWalk } from "../../seal";
import type { Store } from "../../store";
import type { PassUseOutcome } from "./types";

const statement = `update pass_use set state = $4, outcome = $5::jsonb, ended_at = now()
  where person_id = $1 and goal_id = $2 and action_id = $3 and state = 'sending'
  returning action_id`;

export async function endPassUse(
  { query, vault }: Store,
  personId: string,
  goalId: string,
  actionId: string,
  outcome: PassUseOutcome,
  detail?: unknown,
): Promise<boolean> {
  const seal = (value: Json) => vault.seal(personId, value);
  const paths = clearPathsOf(sealInventory.pass_use.outcome);

  const sealed =
    detail === undefined || detail === null
      ? null
      : JSON.stringify(await sealWalk(detail as Json, paths, seal));

  return (await query(statement, [personId, goalId, actionId, outcome, sealed])).length > 0;
}
