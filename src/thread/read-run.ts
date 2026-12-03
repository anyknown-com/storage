import { frozenSeqs } from "../purge/frozen/frozen-seqs";
import type { Store } from "../store";
import { chunkedColumns } from "./chunked-body";
import { openRows } from "./open-rows";
import type { ThreadKind, ThreadRow } from "./row";

const run = `select ${chunkedColumns} from thread where person_id = $1 and run_id = $2 and kind = any($3::text[]) and seq < $4 and seq not in (${frozenSeqs}) order by seq desc limit $5`;

const select = `select * from (${run}) run order by seq`;

export async function readRun(
  store: Store,
  personId: string,
  runId: string,
  kinds: ThreadKind[],
  beforeSeq: number,
  limit: number,
): Promise<ThreadRow[]> {
  const rows = await store.query<ThreadRow>(select, [personId, runId, kinds, beforeSeq, limit]);

  return openRows(store, personId, rows);
}
