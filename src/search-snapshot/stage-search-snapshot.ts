import type { Query } from "../query";
import type { NewSearchSnapshot } from "./search-snapshot";

const statement = `with intent as (
    delete from pending_bytes where person_id = $1 and key = $2 returning key
  )
  insert into search_snapshot (person_id, key, to_seq, fingerprint, search_epoch, units, rows, size, state)
  select $1, key, $3, $4, $5, $6, $7, $8, 'staged' from intent
  returning key`;

export async function stageSearchSnapshot(
  query: Query,
  snapshot: NewSearchSnapshot,
): Promise<boolean> {
  const staged = await query(statement, [
    snapshot.personId,
    snapshot.key,
    snapshot.toSeq,
    snapshot.fingerprint,
    snapshot.searchEpoch,
    snapshot.units,
    snapshot.rows,
    snapshot.size,
  ]);

  return staged.length > 0;
}
