import { clearPathsOf, type Json, openWalk, sealInventory } from "../../seal";
import type { Store } from "../../store";
import type { ThreadKind } from "../../thread/row";

export async function openThreadBody(
  store: Store,
  personId: string,
  kind: ThreadKind,
  body: unknown,
): Promise<Json> {
  return openWalk(body as Json, clearPathsOf(sealInventory.thread.body, kind), (token) =>
    store.vault.open(personId, token),
  );
}
