import { frozenSeqs } from "../purge/frozen/frozen-seqs";
import type { Store } from "../store";
import type { ThreadKind } from "./row";

const select = `select 1 from thread where person_id = $1 and seq > $2 and seq not in (${frozenSeqs}) and ($4::text[] is null or kind <> all($4)) order by seq offset $3 limit 1`;

export async function rowsAfterExceed(
  store: Store,
  personId: string,
  afterSeq: number,
  count: number,
  except?: ThreadKind[],
): Promise<boolean> {
  const rows = await store.query(select, [personId, afterSeq, count, except ?? null]);

  return rows.length > 0;
}
