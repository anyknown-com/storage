import type { Query } from "../query";
import { columns, type StoredFile } from "./file";

const select = `select ${columns} from file where person_id = $1 and id = $2 and not purge_pending`;

export async function readFile(
  query: Query,
  personId: string,
  id: string,
): Promise<StoredFile | null> {
  const [stored] = await query<StoredFile>(select, [personId, id]);

  return stored ?? null;
}
