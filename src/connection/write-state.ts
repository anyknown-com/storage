import type { Store } from "../store";
import { columns, type ConnectionState, type StoredConnection } from "./connection";

const update = `update connection set state = $3, revision = gen_random_uuid()
  where person_id = $1 and provider = $2 and revision = $4
  returning ${columns}`;

export async function writeState(
  { query }: Store,
  personId: string,
  provider: string,
  state: ConnectionState,
  base: string,
): Promise<StoredConnection | null> {
  const [stored] = await query<StoredConnection>(update, [personId, provider, state, base]);

  return stored ?? null;
}
