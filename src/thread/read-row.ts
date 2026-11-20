import { frozenSeqs } from "../purge/frozen/frozen-seqs";
import type { Store } from "../store";
import { chunkedColumns } from "./chunked-body";
import { openRow } from "./open-row";
import type { ThreadRow } from "./row";

const select = `select ${chunkedColumns} from thread where person_id = $1 and id = $2 and seq not in (${frozenSeqs})`;

export async function readRow(
  store: Store,
  personId: string,
  id: string,
): Promise<ThreadRow | null> {
  const [row] = await store.query<ThreadRow>(select, [personId, id]);

  return row ? openRow(store, personId, row) : null;
}
