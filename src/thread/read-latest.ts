import { frozenSeqs } from "../purge/frozen/frozen-seqs";
import type { Store } from "../store";
import { pagedColumns, pageOf } from "./chunked-body";
import { openRows } from "./open-rows";
import type { ThreadKind, ThreadRow } from "./row";

const latest = `select ${pagedColumns("$5::bigint")} from thread where person_id = $1 and seq not in (${frozenSeqs}) and ($3::text[] is null or kind = any($3)) and ($4::text[] is null or kind <> all($4)) order by seq desc limit $2`;

const select = `select * from (${pageOf(latest, "seq desc", "$5::bigint")}) latest order by seq`;

export async function readLatest(
  store: Store,
  personId: string,
  limit: number,
  kinds?: ThreadKind[],
  except?: ThreadKind[],
  bytes?: number,
): Promise<ThreadRow[]> {
  const rows = await store.query<ThreadRow>(select, [
    personId,
    limit,
    kinds ?? null,
    except ?? null,
    bytes ?? null,
  ]);

  return openRows(store, personId, rows);
}
