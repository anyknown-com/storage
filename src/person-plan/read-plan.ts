import type { Query } from "../query";
import type { PersonPlan } from "./person-plan";

const select = `select plan, plan_until as "planUntil" from person where id = $1`;

export async function readPlan(query: Query, personId: string): Promise<PersonPlan | null> {
  const [row] = await query<PersonPlan>(select, [personId]);

  return row ?? null;
}
