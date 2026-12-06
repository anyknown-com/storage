import type { Sealed } from "../connection/connection";
import type { NewThreadRow, ThreadRow } from "../thread/row";

export type SignalKind = "time" | "mail" | "hook" | "watch";

export type SignalState = "on" | "paused" | "ended" | "deleted";

export type SignalWho = "ai" | "person" | "loop";

export type SignalOp = "add" | "set" | "pause" | "resume" | "delete" | "end" | "rotate";

export type SignalSpec =
  | { kind: "time"; cron: string[] }
  | { kind: "time"; at: string }
  | { kind: "mail"; from: string[]; subject: string[] }
  | { kind: "hook" }
  | { kind: "watch"; url: string; every: number };

export type SignalModel = Record<string, unknown>;

export type SignalExecutionMode = "sub_thread" | "sub_agent";

export type SignalPermissionMode = "auto" | "ask";

export type SignalCursor = { historyId: string; seenAt: string };

export type SignalWatch = {
  up: boolean;
  since: string;
  count: number;
  lastAt: string;
  status: number | null;
};

export type SignalFailing = {
  reason: "error" | "connection" | "scope";
  provider: string | null;
  since: string;
  fire: string | null;
};

export type SignalRunning = { runId: string; fires: string[]; at: string };

export type SignalBody = {
  op: SignalOp;
  signalId: string;
  fields: string[];
  by: SignalWho;
  after: Pick<
    StoredSignal,
    | "title"
    | "summary"
    | "instruction"
    | "spec"
    | "scope"
    | "model"
    | "executionMode"
    | "permissionMode"
    | "state"
  >;
};

export type StoredSignal = {
  id: string;
  kind: SignalKind;
  title: string;
  summary: string;
  instruction: string;
  spec: SignalSpec;
  scope: string;
  model: SignalModel | null;
  executionMode: SignalExecutionMode;
  permissionMode: SignalPermissionMode;
  state: SignalState;
  nextAt: Date | null;
  retryAt: Date | null;
  cursor: SignalCursor | null;
  watch: SignalWatch | null;
  failing: SignalFailing | null;
  running: SignalRunning | null;
  handledSeq: number;
  revision: string;
  createdAt: Date;
  updatedAt: Date;
};

export type SignalContent = Pick<
  StoredSignal,
  "id" | "kind" | "title" | "summary" | "instruction" | "spec" | "scope" | "model"
> &
  Partial<Pick<StoredSignal, "executionMode" | "permissionMode">>;

export type SignalFields = Partial<
  Pick<
    SignalContent,
    | "title"
    | "summary"
    | "instruction"
    | "spec"
    | "scope"
    | "model"
    | "executionMode"
    | "permissionMode"
  >
>;

export type SignalHook = Sealed & { hash: string };

export type SignalChange = { personId: string; by: SignalWho } & (
  | {
      op: "add";
      signal: SignalContent;
      nextAt: Date | null;
      cursor: SignalCursor | null;
      hook: SignalHook | null;
    }
  | { op: "set"; signalId: string; revision: string; fields: SignalFields; nextAt: Date | null }
  | { op: "pause" | "delete" | "end"; signalId: string; revision: string }
  | {
      op: "resume";
      signalId: string;
      revision: string;
      nextAt: Date | null;
      cursor: SignalCursor | null;
      lateId: string;
    }
  | { op: "rotate"; signalId: string; revision: string; hook: SignalHook }
);

export type SignalRow = Pick<NewThreadRow, "id"> & Partial<Pick<NewThreadRow, "runId" | "model">>;

export type SignalWrite = { signal: StoredSignal; row: ThreadRow; late: ThreadRow | null };

export const columns = `id, kind, title, summary, instruction, spec, scope, model,
  execution_mode as "executionMode", permission_mode as "permissionMode", state,
  next_at as "nextAt", retry_at as "retryAt", cursor, watch, failing, running,
  handled_seq::int as "handledSeq", revision, created_at as "createdAt", updated_at as "updatedAt"`;
