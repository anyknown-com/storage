import { clearPathsOf, type Json, openWalk, sealInventory } from "../seal";
import type { Store } from "../store";
import type { StoredWorkspace } from "./workspace";

export async function openWorkspace(
  { vault }: Store,
  personId: string,
  stored: StoredWorkspace,
): Promise<StoredWorkspace> {
  const open = (token: string) => vault.open(personId, token);

  const openText = async (token: string | null) =>
    token === null ? null : ((await open(token)) as string);

  return {
    ...stored,
    backup:
      stored.backup === null
        ? null
        : await openWalk(stored.backup as Json, clearPathsOf(sealInventory.workspace.backup), open),
    repo: await openText(stored.repo),
    baseRef: await openText(stored.baseRef),
  };
}
