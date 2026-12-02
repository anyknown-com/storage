import { frozenSeqs } from "../purge/frozen/frozen-seqs";
import type { Store } from "../store";
import { chunkedColumns } from "./chunked-body";
import { openRows } from "./open-rows";
import type { ThreadRow } from "./row";

const select = `select ${chunkedColumns} from thread where person_id = $1 and seq = any($2::bigint[]) and seq not in (${frozenSeqs}) order by seq`;

export async function readSeqs(
  store: Store,
  personId: string,
  seqs: number[],
): Promise<ThreadRow[]> {
  const rows = await store.query<ThreadRow>(select, [personId, seqs]);

  return openRows(store, personId, rows);
}
