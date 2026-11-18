import type { Query } from "../../query";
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

export function readSignals(query: Query, personId: string): Promise<Signal[]> {
  return query<Signal>(select, [personId]);
}
