import { apartPathsOf, clearPathsOf, type Json, sealInventory, sealWalk } from "../seal";
import type { Store } from "../store";
import { cutAtLimit } from "./cut-at-limit";
import type { ThreadKind } from "./row";

const column = sealInventory.thread.body;

export const sealBody = (store: Store, personId: string, kind: ThreadKind, body: unknown) =>
  sealWalk(
    cutAtLimit(personId, kind, body) as Json,
    clearPathsOf(column, kind),
    (value) => store.vault.seal(personId, value),
    apartPathsOf(column, kind),
    // oxlint-disable-next-line no-console -- storage has no log helper; same line shape as loop's log
    (code) => console.warn(JSON.stringify({ code, personId })),
  );
