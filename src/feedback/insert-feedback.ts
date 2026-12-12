import type { Store } from "../store";
import { columns, type NewFeedback, type StoredFeedback } from "./feedback";
import { openFeedback } from "./open-feedback";
import { sealFeedback } from "./seal-feedback";

const insert = `insert into feedback
    (person_id, id, text, screen, version, build, shot_key, report_hash)
  values ($1, $2, $3, $4, $5, $6, $7, $8)
  returning ${columns}`;

export async function insertFeedback(
  store: Store,
  { personId, id, text, screen, version, build, ...feedback }: NewFeedback,
): Promise<StoredFeedback> {
  const params = [
    personId,
    id,
    await sealFeedback(store, personId, text),
    JSON.stringify(screen),
    version,
    build,
    feedback.shotKey ?? null,
    feedback.reportHash ?? null,
  ];

  const [stored] = await store.query<StoredFeedback>(insert, params);

  return openFeedback(store, stored);
}
