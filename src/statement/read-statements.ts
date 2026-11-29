import type { Store } from "../store";
import { openStatement } from "./open-statement";
import { columns, type StoredStatement } from "./statement";

const select = `select ${columns} from statement where person_id = $1 order by created_at, id`;

export async function readStatements(store: Store, personId: string): Promise<StoredStatement[]> {
  const stored = await store.query<StoredStatement>(select, [personId]);

  return Promise.all(stored.map((statement) => openStatement(store, personId, statement)));
}
