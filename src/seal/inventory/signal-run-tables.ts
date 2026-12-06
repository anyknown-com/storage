import type { TableSeal } from "../types";

export const signalRunTables = {
  signal_runs: {
    person_id: "clear",
    id: "clear",
    signal_id: "clear",
    execution_mode: "clear",
    status: "clear",
    trigger_cause: "clear",
    fire_count: "clear",
    sub_thread_id: "clear",
    sub_agent_run_id: "clear",
    report_seq: "clear",
    model: "clear",
    summary: "sealed",
    error: "sealed",
    actions: "clear",
    duration_ms: "clear",
    input_tokens: "clear",
    output_tokens: "clear",
    started_at: "clear",
    ended_at: "clear",
  },
} as const satisfies Record<string, TableSeal>;
