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
  | "permission"
  | "memory"
  | "app"
  | "comment"
  | "signal"
  | "fire"
  | "report"
  | "remind"
  | "summary"
  | "notice"
  | "resume"
  | "takedown"
  | "purge";

export type ThreadRow = {
  personId: string;
  seq: number;
  id: string;
  kind: ThreadKind;
  itemId: string | null;
  runId: string | null;
  model: string | null;
  body: unknown;
  createdAt: Date;
};

export type NewThreadRow = Pick<ThreadRow, "personId" | "id" | "kind" | "body"> &
  Partial<Pick<ThreadRow, "itemId" | "runId" | "model">>;

export const columns = `person_id as "personId", seq::int as seq, id, kind, item_id as "itemId",
  run_id as "runId", model, body, created_at as "createdAt"`;
