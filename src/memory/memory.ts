import type { NewThreadRow, ThreadRow } from "../thread/row";

export type MemoryRead = "always" | "match" | "search";

export type MemoryWho = "person" | "ai";

export type MemoryState = "live" | "replaced" | "deleted";

export type MemoryCategory = "preference" | "work-rule" | "habit";

export type MemoryFileKind = "reference" | "program";

export type MemoryAction =
  | "add"
  | "replace"
  | "again"
  | "set"
  | "delete"
  | "restore"
  | "attach"
  | "detach"
  | "link-changed";

export type MemoryLink = {
  url: string;
  raw: string;
  name: string;
  hash: string;
  addedAt: string;
  changedAt: string | null;
  state: "ok" | "failed";
};

export type MemoryBody = {
  action: MemoryAction;
  memoryId: string;
  title: string;
  when: string | null;
  scope: { id: string; title: string } | null;
  read: MemoryRead;
  by: MemoryWho;
  source: MemoryWho;
  agreed?: true;
  replaces?: { id: string; title: string };
  fields?: ("scope" | "read" | "cite" | "category")[];
  attachment?: { kind: MemoryFileKind | "link"; name: string };
};

export type StoredMemory = {
  id: string;
  scopeId: string | null;
  read: MemoryRead;
  title: string;
  when: string | null;
  body: string;
  links: MemoryLink[];
  source: MemoryWho;
  agreed: boolean;
  alwaysSeq: number | null;
  alwaysRev: number | null;
  scopeBy: MemoryWho;
  readBy: MemoryWho;
  cite: boolean;
  category: MemoryCategory | null;
  state: MemoryState;
  replaces: string | null;
  replacedBy: string | null;
  fromSeq: number | null;
  seq: number;
  createdAt: Date;
  stateAt: Date;
};

export type MemoryContent = Omit<
  StoredMemory,
  | "links"
  | "cite"
  | "category"
  | "state"
  | "replaces"
  | "replacedBy"
  | "seq"
  | "createdAt"
  | "stateAt"
> &
  Partial<Pick<StoredMemory, "cite" | "category">>;

export type MemoryFile = { fileId: string; kind: MemoryFileKind };

export type MemoryChange = { personId: string; by: MemoryWho } & (
  | { action: "add"; memory: MemoryContent; files: MemoryFile[] }
  | { action: "replace"; replaces: string; memory: MemoryContent }
  | { action: "again"; memoryId: string }
);

export type MemoryRow = Pick<NewThreadRow, "id"> & Partial<Pick<NewThreadRow, "runId" | "model">>;

export type MemoryWrite = { memory: StoredMemory; row: ThreadRow };

export const columns = `id, scope_id as "scopeId", read, title, "when", body, links, source, agreed,
  always_seq::int as "alwaysSeq", always_rev::int as "alwaysRev", scope_by as "scopeBy",
  read_by as "readBy", cite, category, state, replaces, replaced_by as "replacedBy",
  from_seq::int as "fromSeq", seq::int as seq, created_at as "createdAt", state_at as "stateAt"`;
