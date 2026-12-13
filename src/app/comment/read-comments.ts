import type { Store } from "../../store";
import { columns, commentFix, resolution } from "./columns";
import { lineage, workingLineage } from "./delivery";
import { openComment } from "./open-comment";
import type { AppComment } from "./types";

const select = `with ${lineage("$1")}, ${workingLineage("$1")}
  select ${columns}, ${resolution}, a.person_id as "ownerId"
  from app_comment as c join app as a on a.id = c.app_id
  ${commentFix()}
  where c.app_id = $1 and not a.purge_pending and ($2::uuid is null or c.author = $2 or
    (c.author = a.person_id and exists (
      select 1 from app_comment as parent
      where parent.app_id = c.app_id and parent.id = c.parent_id and parent.author = $2
    )))
  order by c.created_at, c.id`;

export async function readComments(
  store: Store,
  appId: string,
  viewer?: string,
): Promise<AppComment[]> {
  const comments = await store.query<AppComment & { ownerId: string }>(select, [
    appId,
    viewer ?? null,
  ]);

  return Promise.all(
    comments.map(({ ownerId, ...comment }) => openComment(store, ownerId, comment)),
  );
}
