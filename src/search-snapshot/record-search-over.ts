import type { Query } from "../query";
import type { SearchOver } from "./search-snapshot";

const statement = `with retired as (
    update search_snapshot set state = 'retired' where person_id = $1 and state in ('live', 'lost')
  ),
  cleared as (
    delete from search_snapshot where person_id = $1 and state = 'over'
  )
  insert into search_snapshot
    (person_id, to_seq, fingerprint, search_epoch, purge_epoch, units, rows, state)
  values ($1, $2, $3, $4, $5, $6, $7, 'over')`;

export async function recordSearchOver(query: Query, over: SearchOver): Promise<void> {
  await query(statement, [
    over.personId,
    over.toSeq,
    over.fingerprint,
    over.searchEpoch,
    over.purgeEpoch,
    over.units,
    over.rows,
  ]);
}
