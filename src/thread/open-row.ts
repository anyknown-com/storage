import { clearPathsOf, type Json, openWalk, sealInventory } from "../seal";
import type { Store } from "../store";
import type { ThreadRow } from "./row";

export async function openRow<Row extends ThreadRow>(
  store: Store,
  personId: string,
  row: Row,
): Promise<Row> {
  const paths = clearPathsOf(sealInventory.thread.body, row.kind);

  const body = await openWalk(row.body as Json, paths, (token) =>
    store.vault.open(personId, token),
  ).catch((cause: unknown) => {
    throw new Error(`thread row ${row.id} of person ${personId} does not open`, { cause });
  });

  return { ...row, body } as Row;
}
