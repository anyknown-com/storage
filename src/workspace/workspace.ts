import type { ThreadRow } from "../thread/row";

export type StoredWorkspace = {
  scope: string;
  backup: unknown;
  repo: string | null;
  baseRef: string | null;
  baseSha: string | null;
  revision: string;
  updatedAt: Date;
};

export type WorkspaceRow = Omit<StoredWorkspace, "revision" | "updatedAt"> & { personId: string };

export type WorkspaceCommit = { workspace: StoredWorkspace; row: ThreadRow };

export const columns = `scope, backup, repo, base_ref as "baseRef", base_sha as "baseSha", revision,
  updated_at as "updatedAt"`;
