import type { Store } from "../store";
import { openSubThread } from "./open-sub-thread";
import { columns, type StoredSubThread, type SubThreadChange } from "./sub-thread";

// a key in $4 sets its column, also to null; a key left out keeps it
const update = `update sub_thread set
    title = coalesce($3, title),
    state = coalesce($4::jsonb ->> 'state', state),
    tab_group_id = case when $4::jsonb ? 'tabGroupId' then $4::jsonb ->> 'tabGroupId'
      else tab_group_id end,
    model = case when $4::jsonb ? 'model' then nullif($4::jsonb -> 'model', 'null'::jsonb)
      else model end,
    archived_at = case $4::jsonb ->> 'state' when 'archived' then coalesce(archived_at, now())
      when 'open' then null else archived_at end,
    revision = gen_random_uuid(),
    updated_at = now()
  where person_id = $1 and id = $2
  returning ${columns}`;

export async function updateSubThread(
  store: Store,
  personId: string,
  id: string,
  { title, ...change }: SubThreadChange,
): Promise<StoredSubThread | null> {
  const sealed = title === undefined ? null : await store.vault.seal(personId, title);
  const params = [personId, id, sealed, JSON.stringify(change)];
  const [stored] = await store.query<StoredSubThread>(update, params);

  return stored ? openSubThread(store, personId, stored) : null;
}
