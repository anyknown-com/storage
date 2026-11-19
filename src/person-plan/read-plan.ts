import type { Store } from "../store";
import type { PersonPlan } from "./person-plan";

const select = `select plan, plan_until as "planUntil" from person where id = $1`;

export async function readPlan({ query }: Store, personId: string): Promise<PersonPlan | null> {
  const [row] = await query<PersonPlan>(select, [personId]);

  return row ?? null;
}
