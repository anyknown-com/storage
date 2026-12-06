import type { Store } from "../store";
import { openSubAgentRun } from "./open-sub-agent-run";
import { columns, type StoredSubAgentRun } from "./sub-agent-run";

const update = `update sub_agent_run set status = 'error', error = 'interrupted', ended_at = now()
  where person_id = $1 and status = 'running' and id <> all($2::uuid[])
  returning ${columns}`;

export async function reconcileStaleSubAgentRuns(
  store: Store,
  personId: string,
  liveIds: string[],
): Promise<StoredSubAgentRun[]> {
  const stored = await store.query<StoredSubAgentRun>(update, [personId, liveIds]);

  return Promise.all(stored.map((run) => openSubAgentRun(store, personId, run)));
}
