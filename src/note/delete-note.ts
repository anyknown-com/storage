import type { Store } from "../store";

const remove = `update note set trashed_at = now(), revision = gen_random_uuid()
  where person_id = $1 and id = $2 and revision = $3 and trashed_at is null returning revision`;

export async function moveNoteToTrash(
  { query }: Store,
  personId: string,
  id: string,
  revision: string,
): Promise<string | null> {
  const [moved] = await query<{ revision: string }>(remove, [personId, id, revision]);

  return moved?.revision ?? null;
}

export async function deleteNote(
  store: Store,
  personId: string,
  id: string,
  revision: string,
): Promise<boolean> {
  return (await moveNoteToTrash(store, personId, id, revision)) !== null;
}
