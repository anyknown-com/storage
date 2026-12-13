import type { Store } from "../store";
import { insertNoteChange } from "./insert-note-change";
import { columns, previewOf, type NoteAiWrite, type NoteEdit, type StoredNote } from "./note";
import { openNote } from "./open-note";

const statement = `with prior as (
    select title, body from note where person_id = $1 and id = $2 and revision = $3 and trashed_at is null
  ),
  updated as (
    update note set
      title = coalesce($4, title),
      body = coalesce($5, body),
      preview = coalesce($6, preview),
      pinned = coalesce(($7::jsonb ->> 'pinned')::boolean, pinned),
      access = coalesce($7::jsonb ->> 'access', access),
      tag = case when $8::boolean then $9 else tag end,
      ai_edited_at = case when $10::boolean then now() else ai_edited_at end,
      ai_seq = case when $10::boolean then $11::bigint else ai_seq end,
      revision = gen_random_uuid(),
      updated_at = now()
    where person_id = $1 and id = $2 and revision = $3 and trashed_at is null
    returning ${columns}
  ),
  ${insertNoteChange}
  select * from updated`;

export async function setNote(
  store: Store,
  personId: string,
  id: string,
  revision: string,
  { title, body, tag, ...change }: NoteEdit,
  ai?: NoteAiWrite,
): Promise<StoredNote | null> {
  const seal = (value: string) => store.vault.seal(personId, value);

  const params = [
    personId,
    id,
    revision,
    title === undefined ? null : await seal(title),
    body === undefined ? null : await seal(body),
    body === undefined ? null : await seal(previewOf(body)),
    JSON.stringify(change),
    tag !== undefined,
    tag ? await seal(tag) : null,
    ai !== undefined,
    ai?.seq ?? null,
  ];

  const [stored] = await store.query<StoredNote>(statement, params);

  return stored ? openNote(store, personId, stored) : null;
}
