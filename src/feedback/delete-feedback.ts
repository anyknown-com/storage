import type { Store } from "../store";

const remove = `delete from feedback
  where person_id = $1 and id = $2::uuid and state <> 'merging'
  returning id`;

export async function deleteFeedback(store: Store, personId: string, id: string): Promise<boolean> {
  const removed = await store.query<{ id: string }>(remove, [personId, id]);

  return removed.length > 0;
}
