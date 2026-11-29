import type { Store } from "../store";
import { openStatement } from "./open-statement";
import { sealStatement } from "./seal-statement";
import { columns, type NewStatement, type StoredStatement } from "./statement";

const update = `update statement set text = $3, reading = $4::jsonb, patterns = $5::jsonb
  where person_id = $1 and id = $2
  returning ${columns}`;

export async function setStatement(
  store: Store,
  personId: string,
  id: string,
  statement: NewStatement,
): Promise<StoredStatement | null> {
  const sealed = await sealStatement(store, personId, statement);
  const [stored] = await store.query<StoredStatement>(update, [personId, id, ...sealed]);

  return stored ? openStatement(store, personId, stored) : null;
}
