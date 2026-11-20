import { frozenSeqs } from "../purge/frozen/frozen-seqs";
import type { Store } from "../store";
import { chunkedColumns } from "./chunked-body";
import { openRows } from "./open-rows";
import type { ThreadKind, ThreadRow } from "./row";

const select = `select * from (select ${chunkedColumns} from thread where person_id = $1 and seq not in (${frozenSeqs}) and ($3::text[] is null or kind = any($3)) and ($4::text[] is null or kind <> all($4)) order by seq desc limit $2) latest order by seq`;

export async function readLatest(
  store: Store,
  personId: string,
  limit: number,
  kinds?: ThreadKind[],
  except?: ThreadKind[],
): Promise<ThreadRow[]> {
  const rows = await store.query<ThreadRow>(select, [
    personId,
    limit,
    kinds ?? null,
    except ?? null,
  ]);

  return openRows(store, personId, rows);
}
