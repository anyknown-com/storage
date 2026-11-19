import { clearPathsOf, type Json, sealInventory, sealWalk } from "../seal";
import type { Store } from "../store";
import type { WorkspaceRow } from "./workspace";

export async function rowParams({ vault }: Store, row: WorkspaceRow): Promise<unknown[]> {
  const seal = (value: Json) => vault.seal(row.personId, value);

  const backup =
    row.backup === null
      ? null
      : await sealWalk(row.backup as Json, clearPathsOf(sealInventory.workspace.backup), seal);

  return [
    row.personId,
    row.scope,
    JSON.stringify(backup),
    row.repo === null ? null : await seal(row.repo),
    row.baseRef === null ? null : await seal(row.baseRef),
    row.baseSha,
  ];
}
