import type { Store } from "../store";
import { columns, type StoredFile } from "./file";
import { openFile } from "./open-file";

const select = `select ${columns} from file
  where person_id = $1 and id = $2 and not purge_pending and lost_at is null
    and not exists (select 1 from person where id = $1 and deleting_at is not null)`;

export async function readFile(
  store: Store,
  personId: string,
  id: string,
): Promise<StoredFile | null> {
  const [stored] = await store.query<StoredFile>(select, [personId, id]);

  return stored ? openFile(store, personId, stored) : null;
}
