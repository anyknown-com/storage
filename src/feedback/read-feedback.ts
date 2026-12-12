import type { Store } from "../store";
import { columns, type StoredFeedback } from "./feedback";
import { openFeedback } from "./open-feedback";

const select = `select ${columns} from feedback where id = $1::uuid`;

export async function readFeedback(store: Store, id: string): Promise<StoredFeedback | null> {
  const [stored] = await store.query<StoredFeedback>(select, [id]);

  return stored ? openFeedback(store, stored) : null;
}
