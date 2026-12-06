import { frozenSeqs } from "../purge/frozen/frozen-seqs";
import type { Store } from "../store";
import { pagedColumns, pageOf } from "./chunked-body";
import { openRows } from "./open-rows";
import type { ThreadKind, ThreadRow } from "./row";

const after = `select ${pagedColumns("$5::bigint")} from thread where person_id = $1 and sub_thread_id is not distinct from $6::uuid and seq > $2 and seq not in (${frozenSeqs}) and ($4::text[] is null or kind <> all($4)) order by seq limit $3`;

const select = `${pageOf(after, "seq", "$5::bigint")} order by seq`;

export async function readRows(
  store: Store,
  personId: string,
  afterSeq: number,
  limit?: number,
  except?: ThreadKind[],
  bytes?: number,
  subThreadId?: string,
): Promise<ThreadRow[]> {
  const rows = await store.query<ThreadRow>(select, [
    personId,
    afterSeq,
    limit ?? null,
    except ?? null,
    bytes ?? null,
    subThreadId ?? null,
  ]);

  return openRows(store, personId, rows);
}
