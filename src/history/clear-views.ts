import type { Store } from "../store";

const remove = `delete from setting where person_id = $1 and name = any($2::text[])`;

export async function clearViews(store: Store, personId: string, names: string[]): Promise<void> {
  await store.query(remove, [personId, names]);
}
