import type { Store } from "../store";
import { columns, type StoredEnvironment } from "./environment";

const upsert = `insert into environment (person_id, scope, target) values ($1, $2, $3)
  on conflict (person_id, scope) do update
    set target = excluded.target, version = environment.version + 1, updated_at = now()
  returning ${columns}`;

export async function writeEnvironment(
  { query }: Store,
  personId: string,
  scope: string,
  target: string,
): Promise<StoredEnvironment> {
  const [stored] = await query<StoredEnvironment>(upsert, [personId, scope, target]);

  return stored;
}
