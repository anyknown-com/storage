import type { Query } from "../../query";
import type { PassUseOutcome } from "./types";

const statement = `update pass_use set state = $4, outcome = $5::jsonb, ended_at = now()
  where person_id = $1 and goal_id = $2 and action_id = $3 and state = 'sending'
  returning action_id`;

export async function endPassUse(
  query: Query,
  personId: string,
  goalId: string,
  actionId: string,
  outcome: PassUseOutcome,
  detail?: unknown,
): Promise<boolean> {
  const params = [
    personId,
    goalId,
    actionId,
    outcome,
    detail === undefined ? null : JSON.stringify(detail),
  ];

  return (await query(statement, params)).length > 0;
}
