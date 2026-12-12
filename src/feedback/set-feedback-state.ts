import type { Store } from "../store";
import { columns, type FeedbackChange, type FeedbackState, type StoredFeedback } from "./feedback";
import { openFeedback } from "./open-feedback";
import { sealFeedback } from "./seal-feedback";

const update = `update feedback set state = $4, session_url = coalesce($5, session_url),
    branch = coalesce($6, branch), commit = coalesce($7, commit),
    suites = coalesce($8, suites), summary = coalesce($9, summary),
    cause = coalesce($10, cause), unsure = coalesce($11, unsure),
    report_hash = coalesce($12, report_hash), pulls = coalesce($13, pulls),
    updated_at = now()
  where person_id = $1 and id = $2::uuid and state = $3
  returning ${columns}`;

export async function setFeedbackState(
  store: Store,
  personId: string,
  id: string,
  from: FeedbackState,
  change: FeedbackChange,
): Promise<StoredFeedback | null> {
  const seal = (value?: string | null) => sealFeedback(store, personId, value);

  const params = [
    personId,
    id,
    from,
    change.state,
    change.sessionUrl ?? null,
    change.branch ?? null,
    change.commit ?? null,
    change.suites ? JSON.stringify(change.suites) : null,
    await seal(change.summary),
    await seal(change.cause),
    await seal(change.unsure),
    change.reportHash ?? null,
    change.pulls ? JSON.stringify(change.pulls) : null,
  ];

  const [stored] = await store.query<StoredFeedback>(update, params);

  return stored ? openFeedback(store, stored) : null;
}
