import type { Store } from "../store";
import { columns, previewOf, type NewNote, type NoteAiWrite, type StoredNote } from "./note";
import { openNote } from "./open-note";

const insert = `insert into note
    (person_id, id, title, preview, body, tag, access, ai_edited_at, ai_seq, revision)
  values ($1, $2, $3, $4, $5, $6, $7, case when $8::boolean then now() end, $9,
    gen_random_uuid())
  on conflict (person_id, id) do nothing
  returning ${columns}`;

export class NoteExistsError extends Error {}

export async function insertNote(
  store: Store,
  { personId, id, title, body, tag, access }: NewNote,
  ai?: NoteAiWrite,
): Promise<StoredNote> {
  const seal = (value: string) => store.vault.seal(personId, value);

  const params = [
    personId,
    id,
    await seal(title),
    await seal(previewOf(body)),
    await seal(body),
    tag ? await seal(tag) : null,
    access ?? "private",
    ai !== undefined,
    ai?.seq ?? null,
  ];

  const [stored] = await store.query<StoredNote>(insert, params);

  if (!stored) throw new NoteExistsError("Note already exists.");

  return openNote(store, personId, stored);
}
