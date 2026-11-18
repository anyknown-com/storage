import type { Query } from "../query";
import { columns, type StoredWorkspace } from "./workspace";

const select = `select ${columns} from workspace where person_id = $1 and scope = $2`;

export async function readWorkspace(
  query: Query,
  personId: string,
  scope: string,
): Promise<StoredWorkspace | null> {
  const [stored] = await query<StoredWorkspace>(select, [personId, scope]);

  return stored ?? null;
}
