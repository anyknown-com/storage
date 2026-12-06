import type { Store } from "../store";
import { openSubAgentRun } from "./open-sub-agent-run";
import { columns, type StoredSubAgentRun } from "./sub-agent-run";

const select = `select ${columns} from sub_agent_run where person_id = $1 and id = $2`;

export async function readSubAgentRun(
  store: Store,
  personId: string,
  id: string,
): Promise<StoredSubAgentRun | null> {
  const [stored] = await store.query<StoredSubAgentRun>(select, [personId, id]);

  return stored ? openSubAgentRun(store, personId, stored) : null;
}
