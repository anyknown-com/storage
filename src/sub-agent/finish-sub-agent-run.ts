import type { Store } from "../store";
import { openSubAgentRun } from "./open-sub-agent-run";
import { columns, type StoredSubAgentRun, type SubAgentEnd } from "./sub-agent-run";

const update = `update sub_agent_run set status = $3, summary = $4, actions = coalesce($5, actions),
    input_tokens = $6, output_tokens = $7, error = $8, result_seq = $9, ended_at = now()
  where person_id = $1 and id = $2 and status = 'running'
  returning ${columns}`;

export async function finishSubAgentRun(
  store: Store,
  personId: string,
  id: string,
  end: SubAgentEnd,
): Promise<StoredSubAgentRun | null> {
  const params = [
    personId,
    id,
    end.status,
    typeof end.summary === "string" ? await store.vault.seal(personId, end.summary) : null,
    end.actions ?? null,
    end.inputTokens ?? null,
    end.outputTokens ?? null,
    end.error ?? null,
    end.resultSeq ?? null,
  ];

  const [stored] = await store.query<StoredSubAgentRun>(update, params);

  return stored ? openSubAgentRun(store, personId, stored) : null;
}
