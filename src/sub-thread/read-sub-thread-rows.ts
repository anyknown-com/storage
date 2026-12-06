import type { Store } from "../store";
import { readBefore } from "../thread/read-before";
import { readLatest } from "../thread/read-latest";
import type { ThreadRow } from "../thread/row";

export function readSubThreadRows(
  store: Store,
  personId: string,
  subThreadId: string,
  limit: number,
  beforeSeq?: number,
  bytes?: number,
): Promise<ThreadRow[]> {
  if (beforeSeq === undefined)
    return readLatest(store, personId, limit, undefined, undefined, bytes, subThreadId);

  return readBefore(store, personId, beforeSeq, limit, undefined, bytes, subThreadId);
}
