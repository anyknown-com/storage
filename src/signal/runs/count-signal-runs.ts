import type { Store } from "../../store";

export type SignalRunCounts = { total: number; ok: number; failed: number };

const count = `select count(*)::int as total,
    count(*) filter (where status in ('ok', 'quiet'))::int as ok,
    count(*) filter (where status in ('error', 'timeout', 'interrupted'))::int as failed
  from signal_runs
  where person_id = $1 and signal_id = $2::uuid and started_at >= $3`;

export async function countSignalRuns(
  store: Store,
  personId: string,
  signalId: string,
  since: Date,
): Promise<SignalRunCounts> {
  const [counts] = await store.query<SignalRunCounts>(count, [personId, signalId, since]);

  return counts;
}
