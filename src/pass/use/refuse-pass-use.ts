import type { Query } from "../../query";

const statement = `update pass_use set state = 'refused', ended_at = now()
  where person_id = $1 and action_id = $2 and state = 'proposed'
  returning action_id`;

export async function refusePassUse(
  query: Query,
  personId: string,
  actionId: string,
): Promise<boolean> {
  return (await query(statement, [personId, actionId])).length > 0;
}
