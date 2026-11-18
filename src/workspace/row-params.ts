import type { WorkspaceRow } from "./workspace";

export function rowParams(row: WorkspaceRow): unknown[] {
  return [row.personId, row.scope, JSON.stringify(row.backup), row.repo, row.baseRef, row.baseSha];
}
