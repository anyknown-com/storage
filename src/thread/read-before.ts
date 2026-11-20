import { frozenSeqs } from "../purge/frozen/frozen-seqs";
import type { Store } from "../store";
import { chunkedColumns } from "./chunked-body";
import { openRows } from "./open-rows";
import type { ThreadKind, ThreadRow } from "./row";

const select = `select * from (select ${chunkedColumns} from thread where person_id = $1 and seq < $2 and seq not in (${frozenSeqs}) and ($4::text[] is null or kind <> all($4)) order by seq desc limit $3) before order by seq`;

export async function readBefore(
  store: Store,
  personId: string,
  beforeSeq: number,
  limit: number,
  except?: ThreadKind[],
): Promise<ThreadRow[]> {
  const rows = await store.query<ThreadRow>(select, [personId, beforeSeq, limit, except ?? null]);

  return openRows(store, personId, rows);
}
