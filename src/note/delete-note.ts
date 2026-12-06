import type { Store } from "../store";

const remove = `delete from note where person_id = $1 and id = $2 returning id`;

export async function deleteNote({ query }: Store, personId: string, id: string): Promise<boolean> {
  const removed = await query(remove, [personId, id]);

  return removed.length > 0;
}
