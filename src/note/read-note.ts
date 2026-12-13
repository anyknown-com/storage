import type { Store } from "../store";
import { columns, type StoredNote } from "./note";
import { openNote } from "./open-note";

const select = `select ${columns} from note where person_id = $1 and id = $2 and trashed_at is null`;

export async function readNote(
  store: Store,
  personId: string,
  id: string,
): Promise<StoredNote | null> {
  const [stored] = await store.query<StoredNote>(select, [personId, id]);

  return stored ? openNote(store, personId, stored) : null;
}
