import type { Store } from "../store";
import { openSubAgentRun } from "./open-sub-agent-run";
import { columns, type NewSubAgentRun, type StoredSubAgentRun } from "./sub-agent-run";

const insert = `insert into sub_agent_run (person_id, id, parent_sub_thread_id, parent_run_id,
    signal_id, title, prompt, status, model, provider)
  values ($1, $2, $3, $4, $5, $6, $7, 'running', $8, $9)
  returning ${columns}`;

export async function insertSubAgentRun(
  store: Store,
  { personId, id, title, prompt, ...run }: NewSubAgentRun,
): Promise<StoredSubAgentRun> {
  const params = [
    personId,
    id,
    run.parentSubThreadId ?? null,
    run.parentRunId ?? null,
    run.signalId ?? null,
    await store.vault.seal(personId, title),
    await store.vault.seal(personId, prompt),
    run.model ?? null,
    run.provider ?? null,
  ];

  const [stored] = await store.query<StoredSubAgentRun>(insert, params);

  return openSubAgentRun(store, personId, stored);
}
