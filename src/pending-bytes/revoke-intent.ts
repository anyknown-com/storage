import type { Query } from "../query";
import type { BytesIntent } from "./pending-bytes";

const statement = `delete from pending_bytes where person_id = $1 and key = $2 and made_at < $3`;

export async function revokeIntent(
  query: Query,
  intent: Pick<BytesIntent, "personId" | "key">,
  before: Date,
): Promise<void> {
  await query(statement, [intent.personId, intent.key, before]);
}
