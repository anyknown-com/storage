import type { Store } from "../store";

const remove = `update note set trashed_at = now(), revision = gen_random_uuid()
  where person_id = $1 and id = $2 and revision = $3 and trashed_at is null returning id`;

export async function deleteNote(
  { query }: Store,
  personId: string,
  id: string,
  revision: string,
): Promise<boolean> {
  const removed = await query(remove, [personId, id, revision]);

  return removed.length > 0;
}
