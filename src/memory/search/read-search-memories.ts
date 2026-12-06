import type { Store } from "../../store";
import { type JsonMemory, memoryOf } from "../read-memories/memory-of";
import { searchMemorySelect } from "../read-memories/memory-select";
import type { SearchMemories } from "./types";

const live = `${searchMemorySelect}
  where m.person_id = $1 and m.seq > $2 and m.state = 'live' and m.cite and not m.purge_pending
  order by m.created_at desc, m.id`;

const gone = `select id from memory
  where person_id = $1 and ((seq > $2 and (state <> 'live' or not cite)) or purge_pending)`;

export async function readSearchMemories(
  store: Store,
  personId: string,
  afterSeq: number,
): Promise<SearchMemories> {
  const [rows, goneRows] = await Promise.all([
    store.query<Omit<JsonMemory, "uses" | "usedAt">>(live, [personId, afterSeq]),
    store.query<{ id: string }>(gone, [personId, afterSeq]),
  ]);

  return {
    memories: await Promise.all(rows.map((row) => memoryOf(store, personId, row, null))),
    gone: goneRows.map(({ id }) => id),
  };
}
