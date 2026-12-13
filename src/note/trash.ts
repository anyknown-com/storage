import type { Query } from "../query";
import type { Store } from "../store";
import { columns, entryColumns, type NoteEntry, type StoredNote } from "./note";
import { openNote, openNoteEntry } from "./open-note";

export const noteTrashDays = 30;

export type TrashedNote = NoteEntry & {
  revision: string;
  trashedAt: Date;
  expiresAt: Date;
};

const age = `interval '${24 * noteTrashDays} hours'`;
const recoverable = `trashed_at > now() - ${age}`;
const owned = `person_id = $1 and id = $2 and revision = $3 and ${recoverable}`;

const list = `select ${entryColumns}, revision, trashed_at as "trashedAt",
    trashed_at + ${age} as "expiresAt"
  from note where person_id = $1 and ${recoverable}
  order by trashed_at desc, id`;

const restore = `update note set trashed_at = null, revision = gen_random_uuid(), updated_at = now()
  where ${owned} returning ${columns}`;

const remove = `delete from note where ${owned} returning id`;

const expired = `with old as (
    select person_id, id, revision from note where trashed_at <= now() - ${age}
    order by trashed_at, person_id, id limit 500 for update skip locked
  )
  delete from note n using old
  where n.person_id = old.person_id and n.id = old.id and n.revision = old.revision`;

export async function readNoteTrash(store: Store, personId: string): Promise<TrashedNote[]> {
  const rows = await store.query<TrashedNote>(list, [personId]);

  return Promise.all(rows.map((row) => openNoteEntry(store, personId, row)));
}

export async function isTrashed({ query }: Store, personId: string, id: string) {
  const rows = await query(
    `select 1 from note where person_id = $1 and id = $2 and ${recoverable}`,
    [personId, id],
  );

  return rows.length > 0;
}

export async function restoreNote(
  store: Store,
  personId: string,
  id: string,
  revision: string,
): Promise<StoredNote | null> {
  const [row] = await store.query<StoredNote>(restore, [personId, id, revision]);

  return row ? openNote(store, personId, row) : null;
}

export async function permanentlyDeleteNote(
  { query }: Store,
  personId: string,
  id: string,
  revision: string,
) {
  const rows = await query(remove, [personId, id, revision]);

  return rows.length > 0;
}

export async function dropExpiredNotes(query: Query) {
  await query(expired);
}
