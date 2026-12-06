import type { Store } from "../../store";
import { json } from "../fire/json";
import { sealValue } from "../sealed";
import { openSignalRun } from "./open-signal-run";
import { columns, type SignalRunEnd, type StoredSignalRun } from "./signal-run";

const update = `update signal_runs set status = $3, summary = $4, error = $5,
    actions = coalesce($6, actions), input_tokens = $7, output_tokens = $8,
    sub_thread_id = coalesce($9, sub_thread_id),
    sub_agent_run_id = coalesce($10, sub_agent_run_id), report_seq = $11,
    duration_ms = (extract(epoch from now() - started_at) * 1000)::int, ended_at = now()
  where person_id = $1 and id = $2 and status = 'running'
  returning ${columns}`;

export async function finishSignalRun(
  store: Store,
  personId: string,
  id: string,
  end: SignalRunEnd,
): Promise<StoredSignalRun | null> {
  const params = [
    personId,
    id,
    end.status,
    await sealValue(store, personId, end.summary),
    json(await sealValue(store, personId, end.error)),
    end.actions ?? null,
    end.inputTokens ?? null,
    end.outputTokens ?? null,
    end.subThreadId ?? null,
    end.subAgentRunId ?? null,
    end.reportSeq ?? null,
  ];

  const [stored] = await store.query<StoredSignalRun>(update, params);

  return stored ? openSignalRun(store, personId, stored) : null;
}
