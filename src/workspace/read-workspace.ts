import type { Store } from "../store";
import { openWorkspace } from "./open-workspace";
import { columns, type StoredWorkspace } from "./workspace";

const select = `select ${columns} from workspace where person_id = $1 and scope = $2`;

export async function readWorkspace(
  store: Store,
  personId: string,
  scope: string,
): Promise<StoredWorkspace | null> {
  const [stored] = await store.query<StoredWorkspace>(select, [personId, scope]);

  return stored ? openWorkspace(store, personId, stored) : null;
}
