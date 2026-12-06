import type { ReportBody } from "../report/report-signal";
import type { SignalExecutionMode } from "../signal";

export type SignalRunStatus =
  | "running"
  | "ok"
  | "quiet"
  | "error"
  | "timeout"
  | "stopped"
  | "interrupted";

export type SignalRunCause = "time" | "mail" | "hook" | "watch" | "now" | "catch-up";

export type SignalRunError = NonNullable<ReportBody["error"]>;

export type StoredSignalRun = {
  id: string;
  signalId: string;
  executionMode: SignalExecutionMode;
  status: SignalRunStatus;
  triggerCause: SignalRunCause;
  fireCount: number;
  subThreadId: string | null;
  subAgentRunId: string | null;
  reportSeq: number | null;
  model: string | null;
  summary: string | null;
  error: SignalRunError | null;
  actions: number;
  durationMs: number | null;
  inputTokens: number | null;
  outputTokens: number | null;
  startedAt: Date;
  endedAt: Date | null;
};

export type NewSignalRun = Pick<
  StoredSignalRun,
  "id" | "signalId" | "executionMode" | "triggerCause"
> &
  Partial<Pick<StoredSignalRun, "fireCount" | "subThreadId" | "subAgentRunId" | "model">> & {
    personId: string;
  };

export type SignalRunEnd = { status: Exclude<SignalRunStatus, "running"> } & Partial<
  Pick<
    StoredSignalRun,
    | "summary"
    | "error"
    | "actions"
    | "inputTokens"
    | "outputTokens"
    | "subThreadId"
    | "subAgentRunId"
    | "reportSeq"
  >
>;

export const columns = `id, signal_id as "signalId", execution_mode as "executionMode", status,
  trigger_cause as "triggerCause", fire_count as "fireCount", sub_thread_id as "subThreadId",
  sub_agent_run_id as "subAgentRunId", report_seq::int as "reportSeq", model, summary, error,
  actions, duration_ms as "durationMs", input_tokens as "inputTokens",
  output_tokens as "outputTokens", started_at as "startedAt", ended_at as "endedAt"`;
