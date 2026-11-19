import type { Query } from "../../query";

const statement = `with use as (
    select * from pass_use
    where person_id = $1 and goal_id = $2 and action_id = $3 and state = 'sending'
      and outcome is null
  ),
  ended as (
    update pass_use as p set state = 'unknown', ended_at = now() from use as u
    where p.person_id = u.person_id and p.goal_id = u.goal_id and p.action_id = u.action_id
      and u.claimed_at < now() - interval '2 minutes'
    returning p.state
  )
  select state from ended
  union all select state from use where claimed_at >= now() - interval '2 minutes'`;

export async function unknownOfSending(
  query: Query,
  personId: string,
  goalId: string,
  actionId: string,
): Promise<"unknown" | "sending" | null> {
  const [row] = await query<{ state: "unknown" | "sending" }>(statement, [
    personId,
    goalId,
    actionId,
  ]);

  return row?.state ?? null;
}
