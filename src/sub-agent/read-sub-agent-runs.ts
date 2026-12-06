import type { Store } from "../store";
import { openSubAgentRun } from "./open-sub-agent-run";
import { columns, type StoredSubAgentRun } from "./sub-agent-run";

const select = `select ${columns} from sub_agent_run
  where person_id = $1 and ($3::uuid is null or parent_sub_thread_id = $3)
  order by started_at desc, id limit $2`;

export async function readSubAgentRuns(
  store: Store,
  personId: string,
  limit: number,
  parentSubThreadId?: string,
): Promise<StoredSubAgentRun[]> {
  const params = [personId, limit, parentSubThreadId ?? null];
  const stored = await store.query<StoredSubAgentRun>(select, params);

  return Promise.all(stored.map((run) => openSubAgentRun(store, personId, run)));
}
