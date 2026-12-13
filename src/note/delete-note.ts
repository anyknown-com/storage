import type { Store } from "../store";

const remove = `delete from note where person_id = $1 and id = $2 and revision = $3 returning id`;

export async function deleteNote(
  { query }: Store,
  personId: string,
  id: string,
  revision: string,
): Promise<boolean> {
  const removed = await query(remove, [personId, id, revision]);

  return removed.length > 0;
}
