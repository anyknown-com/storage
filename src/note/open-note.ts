import type { Store } from "../store";
import type { NoteEntry, StoredNote } from "./note";

export async function openNoteEntry<Note extends NoteEntry>(
  { vault }: Store,
  personId: string,
  stored: Note,
): Promise<Note> {
  const [title, preview, tag] = await Promise.all([
    vault.open(personId, stored.title),
    vault.open(personId, stored.preview),
    stored.tag === null ? null : vault.open(personId, stored.tag),
  ]);

  return {
    ...stored,
    title: title as string,
    preview: preview as string,
    tag: tag as string | null,
  };
}

export async function openNote(
  store: Store,
  personId: string,
  stored: StoredNote,
): Promise<StoredNote> {
  const [opened, body] = await Promise.all([
    openNoteEntry(store, personId, stored),
    store.vault.open(personId, stored.body),
  ]);

  return { ...opened, body: body as string };
}
