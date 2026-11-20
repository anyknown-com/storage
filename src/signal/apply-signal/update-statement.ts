import { columns as rowColumns } from "../../thread/row";
import { columns, type SignalOp } from "../signal";
import { signalBody } from "./signal-body";
import { withReplay } from "./with-replay";

type Update = { from: string; set: string; before?: string; after?: string; late?: string };

export const noHook = "hook_hash = null, hook_secret = null, hook_iv = null, hook_key_id = null";

export const open = `open as (
    select max(f.seq) as top, (count(*) filter (where f.body->>'cause' <> 'now'))::int as late
    from target as t
    join thread as f on f.person_id = $1 and f.kind = 'fire'
      and f.body->>'signalId' = t.id::text and f.seq > t.handled_seq
  ),`;

export function updateStatement(op: SignalOp, { from, set, before = "", after, late }: Update) {
  const written = after
    ? "select i.*, to_jsonb(u) as signal, (select to_jsonb(l) from late as l) as late"
    : "select i.*, to_jsonb(u) as signal, null::jsonb as late";

  return withReplay(
    `target as (
      select id, handled_seq from signal
      where person_id = $1 and id = $6 and revision = $8::uuid and ${from}
        and not purge_pending and not exists (select 1 from known)
    ),
    ${before}
    updated as (
      update signal set ${set}, revision = gen_random_uuid(), updated_at = now()
      where person_id = $1 and id in (select id from target)
      returning ${columns}
    ),
    inserted as (
      insert into thread (person_id, seq, id, kind, run_id, model, body)
      select $1, thread_next_seq($1), $2, 'signal', $3, $4, ${signalBody(op, "u")}
      from updated as u
      returning ${rowColumns}
    )${after ? `,\n    ${after}` : ""}`,
    `${written} from inserted as i cross join updated as u`,
    late,
  );
}
