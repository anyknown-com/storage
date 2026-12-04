import { withPersonLock } from "../purge/lock/with-person-lock";
import type { Query } from "../query";

const statement = `update file set lost_at = now()
  where person_id = $1 and id = $2 and key = $3 and lost_at is null and not purge_pending
    and not exists (select 1 from person where id = $1 and (deleting_at is not null or importing))
  returning id`;

export async function markLost(
  query: Query,
  personId: string,
  id: string,
  key: string,
  stillMissing?: () => Promise<boolean>,
): Promise<boolean> {
  return withPersonLock(query, personId, async () => {
    if (stillMissing && !(await stillMissing())) return false;

    const marked = await query(statement, [personId, id, key]);

    return marked.length > 0;
  });
}
