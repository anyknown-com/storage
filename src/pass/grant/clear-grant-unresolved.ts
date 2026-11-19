import type { Query } from "../../query";

const statement = `update pass_grant set unresolved = false where person_id = $1 and id = $2`;

export async function clearGrantUnresolved(
  query: Query,
  personId: string,
  grantId: string,
): Promise<void> {
  await query(statement, [personId, grantId]);
}
