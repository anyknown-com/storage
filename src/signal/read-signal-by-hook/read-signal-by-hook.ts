import type { Store } from "../../store";
import type { SignalState } from "../signal";

export type HookSignal = { personId: string; id: string; state: SignalState };

const select = `select person_id as "personId", id, state from signal where hook_hash = $1`;

export async function readSignalByHook({ query }: Store, hash: string): Promise<HookSignal | null> {
  const [signal] = await query<HookSignal>(select, [hash]);

  return signal ?? null;
}
