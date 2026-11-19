import type { Query } from "../../query";

const statement = `update pass_use set state = 'unknown', ended_at = now()
  where person_id = $1 and goal_id = $2 and action_id = $3 and state = 'sending'
    and outcome is null
  returning action_id`;

export async function unknownOfSending(
  query: Query,
  personId: string,
  goalId: string,
  actionId: string,
): Promise<boolean> {
  return (await query(statement, [personId, goalId, actionId])).length > 0;
}
