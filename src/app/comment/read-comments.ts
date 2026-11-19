import type { Query } from "../../query";
import { columns } from "./columns";
import type { AppComment } from "./types";

const select = `select ${columns} from app_comment as c join app as a on a.id = c.app_id
  where c.app_id = $1 and not a.purge_pending and ($2::uuid is null or c.author = $2 or
    (c.author = a.person_id and exists (
      select 1 from app_comment as parent
      where parent.app_id = c.app_id and parent.id = c.parent_id and parent.author = $2
    )))
  order by c.created_at, c.id`;

export function readComments(query: Query, appId: string, viewer?: string): Promise<AppComment[]> {
  return query<AppComment>(select, [appId, viewer ?? null]);
}
