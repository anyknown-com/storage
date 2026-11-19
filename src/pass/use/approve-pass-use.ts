import type { Query } from "../../query";
import { personClosed } from "./person-closed";

const statement = `with open as (select pass_person_open($1))
  update pass_use as u set state = 'approved' from open
  where u.person_id = $1 and u.action_id = $2 and u.state = 'proposed'
  returning u.action_id`;

export async function approvePassUse(
  query: Query,
  personId: string,
  actionId: string,
): Promise<boolean> {
  const approved = await query(statement, [personId, actionId]).catch((error: unknown) => {
    if (personClosed(error)) return [];

    throw error;
  });

  return approved.length > 0;
}
