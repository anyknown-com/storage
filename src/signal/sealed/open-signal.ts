import { clearPathsOf, type Json, openWalk, sealInventory } from "../../seal";
import type { Store } from "../../store";
import type { SignalSpec, StoredSignal } from "../signal";

export async function openSignal<Signal extends StoredSignal>(
  { vault }: Store,
  personId: string,
  signal: Signal,
): Promise<Signal> {
  const open = (token: string) => vault.open(personId, token);

  const openSealed = async <Value>(token: unknown) =>
    (token === null ? null : await open(token as string)) as Value;

  const spec = await openWalk(signal.spec as Json, clearPathsOf(sealInventory.signal.spec), open);

  return {
    ...signal,
    title: await openSealed<string>(signal.title),
    summary: await openSealed<string>(signal.summary),
    instruction: await openSealed<string>(signal.instruction),
    spec: spec as SignalSpec,
    watch: await openSealed<Signal["watch"]>(signal.watch),
    failing: await openSealed<Signal["failing"]>(signal.failing),
  };
}
