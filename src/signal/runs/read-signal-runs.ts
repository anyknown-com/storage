import type { Store } from "../../store";
import { openSignalRun } from "./open-signal-run";
import { columns, type StoredSignalRun } from "./signal-run";

const select = `select ${columns} from signal_runs
  where person_id = $1 and signal_id = $2::uuid
    and ($4::uuid is null or (started_at, id) < (select c.started_at, c.id from signal_runs as c
      where c.person_id = $1 and c.id = $4::uuid))
  order by started_at desc, id desc limit $3`;

export async function readSignalRuns(
  store: Store,
  personId: string,
  signalId: string,
  limit: number,
  beforeId?: string,
): Promise<StoredSignalRun[]> {
  const params = [personId, signalId, limit, beforeId ?? null];
  const stored = await store.query<StoredSignalRun>(select, params);

  return Promise.all(stored.map((run) => openSignalRun(store, personId, run)));
}
