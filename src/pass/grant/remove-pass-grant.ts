import type { Query } from "../../query";

const statement = `delete from pass_grant where person_id = $1 and id = $2 returning id`;

export async function removePassGrant(
  query: Query,
  personId: string,
  grantId: string,
): Promise<boolean> {
  return (await query(statement, [personId, grantId])).length > 0;
}
