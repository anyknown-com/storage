export type ThreadKind =
  | "input"
  | "response"
  | "outline"
  | "assign"
  | "dispatch"
  | "result"
  | "stop"
  | "pause"
  | "question"
  | "answer"
  | "action"
  | "memory"
  | "app"
  | "comment"
  | "signal"
  | "fire"
  | "delivery"
  | "report"
  | "remind"
  | "summary"
  | "notice"
  | "resume"
  | "takedown"
  | "purge"
  | "sub-thread-summary"
  | "sub-agent-result";

export type ThreadRow = {
  personId: string;
  seq: number;
  id: string;
  kind: ThreadKind;
  itemId: string | null;
  subThreadId: string | null;
  runId: string | null;
  model: string | null;
  body: unknown;
  createdAt: Date;
};

export type NewThreadRow = Pick<ThreadRow, "personId" | "id" | "kind" | "body"> &
  Partial<Pick<ThreadRow, "itemId" | "subThreadId" | "runId" | "model">>;

export const columns = `person_id as "personId", seq::int as seq, id, kind, item_id as "itemId",
  sub_thread_id as "subThreadId", run_id as "runId", model, body, created_at as "createdAt"`;
