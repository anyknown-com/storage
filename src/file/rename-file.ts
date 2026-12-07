import type { Store } from "../store";

const statement = `update file set name = $3
  where person_id = $1 and id = $2 and not purge_pending and lost_at is null
    and not exists (select 1 from person where id = $1 and deleting_at is not null)
  returning id`;

export async function renameFile(
  store: Store,
  personId: string,
  id: string,
  name: string,
): Promise<boolean> {
  const renamed = await store.query(statement, [
    personId,
    id,
    await store.vault.seal(personId, name),
  ]);

  return renamed.length > 0;
}
