import type { Store } from "../../store";
import { lostSeqRace } from "../../thread/lost-seq-race";
import { openRow } from "../../thread/open-row";
import { columns as rowColumns, type ThreadRow } from "../../thread/row";
import { sealBody } from "../../thread/seal-body";
import { next } from "../apply-signal/with-replay";
import { openSignal } from "../sealed";
import { columns, type StoredSignal } from "../signal";
import { json, rowOf, type JsonRow } from "./json";

export type FireBody = {
  signalId: string;
  cause: "time" | "mail" | "hook" | "now" | "catch-up";
  at: string;
  mail?: { id: string; from: string; subject: string; date: string };
  hook?: { contentType: string; event: string | null; agent: string | null; body: string };
};

// signalId comes from the signal, so a fire never names another one
export type FireRow = { id: string; body: Omit<FireBody, "signalId"> };

export type SignalKey = { personId: string; id: string };

export type Fired = { fire: ThreadRow | null; signal: StoredSignal };

type Written = StoredSignal & { fire: JsonRow | null };

const statement = `with target as (
    select id from signal
    where person_id = $1 and id = $2::uuid and state <> 'deleted' and not purge_pending
      and next_at is not distinct from $5::timestamptz
  ),
  inserted as (
    insert into thread (person_id, seq, id, kind, body)
    select $1, ${next}, $3::uuid, 'fire', $4::jsonb || jsonb_build_object('signalId', t.id)
    from target as t
    on conflict (person_id, id) do nothing
    returning ${rowColumns}
  ),
  updated as (
    update signal set next_at = $6::timestamptz
    where person_id = $1 and id in (select id from target)
    returning ${columns}
  )
  select u.*, (select to_jsonb(i) from inserted as i) as fire from updated as u`;

export async function fireSignal(
  store: Store,
  row: FireRow,
  signal: SignalKey & Pick<StoredSignal, "nextAt">,
  nextAt: Date | null,
): Promise<Fired | null> {
  const { personId } = signal;
  const body = await sealBody(store, personId, "fire", row.body);
  const params = [personId, signal.id, row.id, json(body), signal.nextAt, nextAt];

  const [written] = await store.query<Written>(statement, params).catch((error: unknown) => {
    if (lostSeqRace(error)) return store.query<Written>(statement, params);

    throw error;
  });

  if (!written) return null;

  const { fire, ...stored } = written;

  return {
    fire: fire && (await openRow(store, personId, rowOf(fire))),
    signal: await openSignal(store, personId, stored),
  };
}
