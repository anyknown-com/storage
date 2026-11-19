import type { Query } from "../query";
import type { Plan } from "./person-plan";

const statement = `update person set plan = $2, plan_until = $3 where id = $1`;

export async function setPlan(
  query: Query,
  personId: string,
  plan: Plan,
  until: Date | null,
): Promise<void> {
  await query(statement, [personId, plan, until]);
}
