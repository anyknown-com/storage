import type { Store } from "../../store";
import { openSignalRun } from "./open-signal-run";
import { columns, type StoredSignalRun } from "./signal-run";

const update = `update signal_runs set status = 'interrupted', ended_at = now()
  where person_id = $1 and status = 'running' and id <> all($2::uuid[])
  returning ${columns}`;

export async function reconcileSignalRuns(
  store: Store,
  personId: string,
  liveIds: string[],
): Promise<StoredSignalRun[]> {
  const stored = await store.query<StoredSignalRun>(update, [personId, liveIds]);

  return Promise.all(stored.map((run) => openSignalRun(store, personId, run)));
}
