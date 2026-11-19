import type { Store } from "../../store";
import { lostSeqRace } from "../../thread/lost-seq-race";
import { openRow } from "../../thread/open-row";
import { columns as rowColumns, type ThreadRow } from "../../thread/row";
import { sealBody } from "../../thread/seal-body";
import { next, withReplay } from "../apply-signal/with-replay";
import type { SignalKey } from "../fire/fire-signal";
import { json, signalOf, type JsonSignal } from "../fire/json";
import { openSignal, sealValue } from "../sealed";
import {
  columns,
  type SignalFailing,
  type SignalRow,
  type SignalWatch,
  type StoredSignal,
} from "../signal";

export type ReportBody = {
  signalId: string;
  title: string;
  fires: number;
  outcome: "told" | "quiet" | "error" | "timeout" | "stopped" | "interrupted" | "late";
  text: string;
  watch?: { up: boolean; status: number | null };
  error?: {
    kind: string;
    message: string;
    retryable: boolean;
    reason?: "connection" | "scope";
    provider?: string;
  };
  retryAt?: string;
  actions?: number;
  fireIds?: string[];
};

// signalId and title come from the signal
export type ReportRow = SignalRow & { body: Omit<ReportBody, "signalId" | "title"> };

export type ReportFields = {
  handled: number | null;
  failing: SignalFailing | null;
  retryAt: Date | null;
  watch?: SignalWatch | null;
  nextAt?: Date | null;
};

export type Reported = { row: ThreadRow; signal: StoredSignal };

type Written = ThreadRow & { signal: JsonSignal; late: null };

// a run that names its fires (the now fires of a paused signal) moves no watermark
const statement = withReplay(
  `target as (
    select id from signal
    where person_id = $1 and id = $5::uuid and state <> 'deleted' and not purge_pending
      and handled_seq = $6::bigint
      and not exists (select 1 from known)
  ),
  updated as (
    update signal set
      handled_seq = case when $7::jsonb ? 'fireIds' or $8::bigint is null then handled_seq
        else greatest(handled_seq, $8::bigint) end,
      running = null, failing = $9::jsonb, retry_at = $10::timestamptz,
      watch = case when $11::jsonb ? 'watch' then $12::jsonb else watch end,
      next_at = case when $11::jsonb ? 'nextAt' then $13::timestamptz else next_at end
    where person_id = $1 and id in (select id from target)
    returning ${columns}
  ),
  inserted as (
    insert into thread (person_id, seq, id, kind, run_id, model, body)
    select $1, ${next}, $2, 'report', $3, $4,
      $7::jsonb || jsonb_build_object('signalId', u.id, 'title', u.title)
    from updated as u
    returning ${rowColumns}
  )`,
  "select i.*, to_jsonb(u) as signal, null::jsonb as late from inserted as i cross join updated as u",
);

export async function reportSignal(
  store: Store,
  row: ReportRow,
  signal: SignalKey & Pick<StoredSignal, "handledSeq">,
  fields: ReportFields,
): Promise<Reported | null> {
  const { personId } = signal;
  const body = await sealBody(store, personId, "report", row.body);

  const params = [
    personId,
    row.id,
    row.runId ?? null,
    row.model ?? null,
    signal.id,
    signal.handledSeq,
    json(body),
    fields.handled,
    json(await sealValue(store, personId, fields.failing)),
    fields.retryAt,
    json(Object.keys(fields)),
    json(await sealValue(store, personId, fields.watch)),
    fields.nextAt ?? null,
  ];

  const [written] = await store.query<Written>(statement, params).catch((error: unknown) => {
    if (lostSeqRace(error)) return store.query<Written>(statement, params);

    throw error;
  });

  if (!written) return null;

  const { signal: stored, late: _, ...reported } = written;

  return {
    row: await openRow(store, personId, reported),
    signal: await openSignal(store, personId, signalOf(stored)),
  };
}
