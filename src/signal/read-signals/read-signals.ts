import type { Store } from "../../store";
import { openSignal } from "../sealed";
import { columns, type StoredSignal } from "../signal";

export type Signal = StoredSignal & { lastReport: { outcome: string; at: string } | null };

const select = `select ${columns},
    (select jsonb_build_object('outcome', r.body->>'outcome', 'at', r.created_at)
      from thread as r
      where r.person_id = s.person_id and r.kind = 'report' and r.body->>'signalId' = s.id::text
      order by r.seq desc limit 1) as "lastReport"
  from signal as s
  where s.person_id = $1 and s.state <> 'deleted'
  order by s.created_at, s.id`;

export async function readSignals(store: Store, personId: string): Promise<Signal[]> {
  const signals = await store.query<Signal>(select, [personId]);

  return Promise.all(signals.map((signal) => openSignal(store, personId, signal)));
}
