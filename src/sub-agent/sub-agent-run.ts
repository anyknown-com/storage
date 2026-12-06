export type SubAgentStatus = "running" | "done" | "error" | "stopped" | "timeout";

export type StoredSubAgentRun = {
  id: string;
  parentSubThreadId: string | null;
  parentRunId: string | null;
  signalId: string | null;
  title: string;
  prompt: string;
  status: SubAgentStatus;
  summary: string | null;
  model: string | null;
  provider: string | null;
  actions: number;
  inputTokens: number | null;
  outputTokens: number | null;
  error: string | null;
  resultSeq: number | null;
  startedAt: Date;
  endedAt: Date | null;
};

export type NewSubAgentRun = Pick<StoredSubAgentRun, "id" | "title" | "prompt"> &
  Partial<
    Pick<StoredSubAgentRun, "parentSubThreadId" | "parentRunId" | "signalId" | "model" | "provider">
  > & { personId: string };

export type SubAgentEnd = { status: Exclude<SubAgentStatus, "running"> } & Partial<
  Pick<
    StoredSubAgentRun,
    "summary" | "actions" | "inputTokens" | "outputTokens" | "error" | "resultSeq"
  >
>;

export const columns = `id, parent_sub_thread_id as "parentSubThreadId",
  parent_run_id as "parentRunId", signal_id as "signalId", title, prompt, status, summary, model,
  provider, actions, input_tokens as "inputTokens", output_tokens as "outputTokens", error,
  result_seq::int as "resultSeq", started_at as "startedAt", ended_at as "endedAt"`;
