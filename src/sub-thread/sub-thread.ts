export type SubThreadKind = "chat" | "signal" | "task";

export type SubThreadState = "open" | "archived";

export type SubThreadModel = Record<string, unknown>;

export type StoredSubThread = {
  id: string;
  title: string;
  kind: SubThreadKind;
  state: SubThreadState;
  parentSeq: number | null;
  signalId: string | null;
  tabGroupId: string | null;
  model: SubThreadModel | null;
  lastSeq: number;
  revision: string;
  createdAt: Date;
  updatedAt: Date;
  archivedAt: Date | null;
};

export type NewSubThread = Pick<StoredSubThread, "id" | "title"> &
  Partial<Pick<StoredSubThread, "kind" | "parentSeq" | "signalId" | "tabGroupId" | "model">> & {
    personId: string;
  };

export type SubThreadChange = Partial<
  Pick<StoredSubThread, "title" | "state" | "tabGroupId" | "model">
>;

export const columns = `id, title, kind, state, parent_seq::int as "parentSeq",
  signal_id as "signalId", tab_group_id as "tabGroupId", model, last_seq::int as "lastSeq",
  revision, created_at as "createdAt", updated_at as "updatedAt", archived_at as "archivedAt"`;
