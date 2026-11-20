import { clearPathsOf, type Json, openWalk, sealInventory } from "../seal";
import type { Store } from "../store";
import type { ThreadRow } from "./row";

const withoutChunks = (body: unknown): [Json, Json | undefined] => {
  if (typeof body !== "object" || body === null || !("chunks" in body))
    return [body as Json, undefined];

  const { chunks, ...walked } = body as Record<string, Json>;

  return [walked, chunks];
};

export async function openRow<Row extends ThreadRow>(
  store: Store,
  personId: string,
  row: Row,
): Promise<Row> {
  const paths = clearPathsOf(sealInventory.thread.body, row.kind);
  const [walked, chunks] = withoutChunks(row.body);

  const body = await openWalk(walked, paths, (token) => store.vault.open(personId, token)).catch(
    (cause: unknown) => {
      throw new Error(`thread row ${row.id} of person ${personId} does not open`, { cause });
    },
  );

  return { ...row, body: chunks === undefined ? body : { ...(body as object), chunks } } as Row;
}
