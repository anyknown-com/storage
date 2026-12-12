import type { Store } from "../store";
import { columns, type StoredFeedback } from "./feedback";
import { openFeedback } from "./open-feedback";

const select = `select ${columns} from feedback
  where person_id = $1 order by made_at desc, id desc limit $2`;

export async function readFeedbackList(
  store: Store,
  personId: string,
  limit: number,
): Promise<StoredFeedback[]> {
  const stored = await store.query<StoredFeedback>(select, [personId, limit]);

  return Promise.all(stored.map((feedback) => openFeedback(store, feedback)));
}
