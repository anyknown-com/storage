import type { Store } from "../store";
import { entryColumns, type NoteEntry } from "./note";
import { openNoteEntry } from "./open-note";

const select = `select ${entryColumns} from note where person_id = $1 and trashed_at is null
  order by pinned desc, updated_at desc, id`;

export async function readNotes(store: Store, personId: string): Promise<NoteEntry[]> {
  const stored = await store.query<NoteEntry>(select, [personId]);

  return Promise.all(stored.map((note) => openNoteEntry(store, personId, note)));
}
