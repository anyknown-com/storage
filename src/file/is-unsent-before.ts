import type { Query } from "../query";
import { unsentBefore } from "./file";

const select = `select exists (select from file as f
  where f.person_id = $2 and f.id = $3 and ${unsentBefore}) as unsent`;

export async function isUnsentBefore(
  query: Query,
  before: Date,
  personId: string,
  id: string,
): Promise<boolean> {
  const [{ unsent }] = await query<{ unsent: boolean }>(select, [before, personId, id]);

  return unsent;
}
