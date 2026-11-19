import { clearPathsOf, type Json, openWalk, sealInventory } from "../../seal";
import type { Store } from "../../store";
import type { PassUse } from "./types";

export async function openUse({ vault }: Store, use: PassUse): Promise<PassUse> {
  const open = (token: string) => vault.open(use.personId, token);
  const paths = clearPathsOf(sealInventory.pass_use.outcome);

  return {
    ...use,
    arguments: (await open(use.arguments as unknown as string)) as PassUse["arguments"],
    outcome: use.outcome === null ? null : await openWalk(use.outcome as Json, paths, open),
  };
}
