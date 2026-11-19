import type { Query } from "../../query";

const statement = `update pass_grant set unresolved = true where person_id = $1 and id = $2`;

export async function markGrantUnresolved(
  query: Query,
  personId: string,
  grantId: string,
): Promise<void> {
  await query(statement, [personId, grantId]);
}
