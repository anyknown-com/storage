import type { ThreadRow } from "../thread/row";

export type ActionLevel = "direct" | "ask" | "never";

export type ActionState =
  | "pending"
  | "sending"
  | "done"
  | "failed"
  | "denied"
  | "canceled"
  | "interrupted"
  | "unknown"
  | "waiting"
  | "refused";

export type ActionSummary = {
  files?: { path: string; added: number; removed: number }[];
  tests?: { passed: number; failed: number };
  query?: string;
  url?: string;
  to?: string[];
  subject?: string;
  event?: { id: string; title: string; start: string; end: string };
};

export type ActionBody = {
  actionId: string;
  tool: string;
  kind: string;
  scope: string;
  args: unknown;
  level: ActionLevel | "answered" | "person";
  state: ActionState;
  at?: string;
  reason?: "never" | "connection" | "stale";
  code?: string;
  summary?: ActionSummary;
  output?: string;
  outputKey?: string;
  question?: string;
  runId?: string;
};

export type ActionRow = Omit<ThreadRow, "kind" | "body"> & { kind: "action"; body: ActionBody };
