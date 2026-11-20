import type { Query } from "../query";
import type { SearchEpochs, SnapshotKey } from "./search-snapshot";

const statement = `with gate as (
    select from person where id = $1 and purge_epoch = $3 and search_epoch = $4 for share
  ),
  swapped as (
    update search_snapshot set state = 'live'
    where person_id = $1 and key = $2 and state = 'staged' and exists (select from gate)
    returning key
  ),
  retired as (
    update search_snapshot set state = 'retired'
    where person_id = $1 and state in ('live', 'lost') and exists (select from swapped)
  ),
  over as (
    delete from search_snapshot
    where person_id = $1 and state = 'over' and exists (select from swapped)
  )
  select key from swapped`;

export async function swapSearchSnapshot(
  query: Query,
  snapshot: SnapshotKey,
  epochs: SearchEpochs,
): Promise<boolean> {
  const swapped = await query(statement, [
    snapshot.personId,
    snapshot.key,
    epochs.purgeEpoch,
    epochs.searchEpoch,
  ]);

  return swapped.length > 0;
}
