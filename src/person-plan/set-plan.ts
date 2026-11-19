import type { Store } from "../store";
import type { Plan } from "./person-plan";

const statement = `update person set plan = $2, plan_until = $3 where id = $1`;

export async function setPlan(
  { query }: Store,
  personId: string,
  plan: Plan,
  until: Date | null,
): Promise<void> {
  await query(statement, [personId, plan, until]);
}
