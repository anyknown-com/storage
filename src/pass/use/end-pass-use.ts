import { clearPathsOf, type Json, sealInventory, sealWalk } from "../../seal";
import type { Store } from "../../store";
import type { PassUseOutcome } from "./types";

const statement = `update pass_use set state = $4, outcome = $5::jsonb, ended_at = now()
  where person_id = $1 and goal_id = $2 and action_id = $3 and state = 'sending'
  returning action_id`;

const failStatement = `update pass_use set state = 'failed', outcome = $4::jsonb, ended_at = now()
  where person_id = $1 and goal_id = $2 and action_id = $3 and kind = 'fill'
    and state in ('approved', 'proposed')
  returning action_id`;

async function sealDetail({ vault }: Store, personId: string, detail: unknown) {
  if (detail === undefined || detail === null) return null;

  const seal = (value: Json) => vault.seal(personId, value);
  const paths = clearPathsOf(sealInventory.pass_use.outcome);

  return JSON.stringify(await sealWalk(detail as Json, paths, seal));
}

export async function endPassUse(
  store: Store,
  personId: string,
  goalId: string,
  actionId: string,
  outcome: PassUseOutcome,
  detail?: unknown,
): Promise<boolean> {
  const sealed = await sealDetail(store, personId, detail);

  return (await store.query(statement, [personId, goalId, actionId, outcome, sealed])).length > 0;
}

export async function failPassUse(
  store: Store,
  personId: string,
  goalId: string,
  actionId: string,
  detail?: unknown,
): Promise<boolean> {
  const sealed = await sealDetail(store, personId, detail);

  return (await store.query(failStatement, [personId, goalId, actionId, sealed])).length > 0;
}
