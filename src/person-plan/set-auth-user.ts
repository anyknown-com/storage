import type { Query } from "../query";

const statement = `update person set auth_user_id = $2 where id = $1`;

export async function setAuthUser(
  query: Query,
  personId: string,
  authUserId: string,
): Promise<void> {
  await query(statement, [personId, authUserId]);
}
