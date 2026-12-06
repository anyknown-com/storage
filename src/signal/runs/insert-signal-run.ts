import type { Store } from "../../store";
import { openSignalRun } from "./open-signal-run";
import { columns, type NewSignalRun, type StoredSignalRun } from "./signal-run";

const insert = `insert into signal_runs (person_id, id, signal_id, execution_mode, status,
    trigger_cause, fire_count, sub_thread_id, sub_agent_run_id, model)
  values ($1, $2, $3, $4, 'running', $5, coalesce($6, 1), $7, $8, $9)
  returning ${columns}`;

export async function insertSignalRun(
  store: Store,
  { personId, id, signalId, executionMode, triggerCause, ...run }: NewSignalRun,
): Promise<StoredSignalRun> {
  const params = [
    personId,
    id,
    signalId,
    executionMode,
    triggerCause,
    run.fireCount ?? null,
    run.subThreadId ?? null,
    run.subAgentRunId ?? null,
    run.model ?? null,
  ];

  const [stored] = await store.query<StoredSignalRun>(insert, params);

  return openSignalRun(store, personId, stored);
}
