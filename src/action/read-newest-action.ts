import type { Store } from "../store";
import { openRow } from "../thread/open-row";
import { columns } from "../thread/row";
import type { ActionRow } from "./action";

const select = `select ${columns} from thread
  where person_id = $1 and kind = 'action' and body->>'actionId' = $2
  order by seq desc limit 1`;

export async function readNewestAction(
  store: Store,
  personId: string,
  actionId: string,
): Promise<ActionRow | null> {
  const [row] = await store.query<ActionRow>(select, [personId, actionId]);

  return row ? openRow(store, personId, row) : null;
}
