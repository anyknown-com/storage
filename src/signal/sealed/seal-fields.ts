import { clearPathsOf, type Json, sealInventory, sealWalk } from "../../seal";
import type { Store } from "../../store";
import type { SignalFields } from "../signal";

export async function sealFields(
  { vault }: Store,
  personId: string,
  { title, summary, instruction, spec }: SignalFields,
) {
  const seal = (value: Json) => vault.seal(personId, value);
  const sealText = (value: string | undefined) => (value === undefined ? null : seal(value));

  return {
    title: await sealText(title),
    summary: await sealText(summary),
    instruction: await sealText(instruction),
    spec:
      spec === undefined
        ? null
        : await sealWalk(spec as Json, clearPathsOf(sealInventory.signal.spec), seal),
  };
}
