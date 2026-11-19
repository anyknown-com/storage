import type { Store } from "../../store";

const select = `select c.app_id as "appId" from app_comment as c join app as a on a.id = c.app_id
  where a.person_id = $1 and c.id = $2 and not a.purge_pending`;

export async function readCommentApp(
  store: Store,
  personId: string,
  commentId: string,
): Promise<string | null> {
  const [row] = await store.query<{ appId: string }>(select, [personId, commentId]);

  return row?.appId ?? null;
}
