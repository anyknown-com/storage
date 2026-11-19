import { clearPathsOf, type Json, sealInventory, sealWalk } from "../seal";
import type { Store } from "../store";
import type { ThreadKind } from "./row";

export const sealBody = (store: Store, personId: string, kind: ThreadKind, body: unknown) =>
  sealWalk(body as Json, clearPathsOf(sealInventory.thread.body, kind), (value) =>
    store.vault.seal(personId, value),
  );
