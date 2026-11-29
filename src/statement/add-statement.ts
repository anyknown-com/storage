import type { Store } from "../store";
import { openStatement } from "./open-statement";
import { sealStatement } from "./seal-statement";
import { columns, type NewStatement, type StoredStatement } from "./statement";

const insert = `insert into statement (person_id, id, text, reading, patterns)
  values ($1, gen_random_uuid(), $2, $3::jsonb, $4::jsonb)
  returning ${columns}`;

export async function addStatement(
  store: Store,
  personId: string,
  statement: NewStatement,
): Promise<StoredStatement> {
  const sealed = await sealStatement(store, personId, statement);
  const [stored] = await store.query<StoredStatement>(insert, [personId, ...sealed]);

  return openStatement(store, personId, stored);
}
