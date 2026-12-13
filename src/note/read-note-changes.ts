import type { Store } from "../store";
import type { StoredNoteChange } from "./note";

const select = `select id, seq::int as seq, title_before as "titleBefore",
    body_before as "bodyBefore", made_at as "madeAt"
  from note_change where person_id = $1 and note_id = $2
    and exists (select 1 from note where person_id = $1 and id = $2 and trashed_at is null)
  order by made_at desc, id`;

export async function readNoteChanges(
  { query, vault }: Store,
  personId: string,
  noteId: string,
): Promise<StoredNoteChange[]> {
  const stored = await query<StoredNoteChange>(select, [personId, noteId]);

  return Promise.all(
    stored.map(async (change) => ({
      ...change,
      titleBefore: (await vault.open(personId, change.titleBefore)) as string,
      bodyBefore: (await vault.open(personId, change.bodyBefore)) as string,
    })),
  );
}
