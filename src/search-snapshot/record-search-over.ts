import type { Query } from "../query";
import type { SearchCounts } from "./search-snapshot";

const statement = `with retired as (
    update search_snapshot set state = 'retired' where person_id = $1 and state in ('live', 'lost')
  ),
  cleared as (
    delete from search_snapshot where person_id = $1 and state = 'over'
  )
  insert into search_snapshot (person_id, to_seq, fingerprint, search_epoch, units, rows, state)
  values ($1, $2, $3, $4, $5, $6, 'over')`;

export async function recordSearchOver(query: Query, counts: SearchCounts): Promise<void> {
  await query(statement, [
    counts.personId,
    counts.toSeq,
    counts.fingerprint,
    counts.searchEpoch,
    counts.units,
    counts.rows,
  ]);
}
