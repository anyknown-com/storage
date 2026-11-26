import type { Store } from "../store";
import { columns, type StoredEnvironment } from "./environment";

const select = `select ${columns} from environment where person_id = $1 and scope = $2`;

export async function readEnvironment(
  { query }: Store,
  personId: string,
  scope: string,
): Promise<StoredEnvironment | null> {
  const [stored] = await query<StoredEnvironment>(select, [personId, scope]);

  return stored ?? null;
}
