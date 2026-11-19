import { columns as rowColumns } from "../../thread/row";
import { next } from "./with-replay";
import { updateStatement } from "./update-statement";

const reported = `exists (select 1 from thread as r
  where r.person_id = $1 and r.kind = 'report' and r.body->>'signalId' = t.id::text
    and r.body->'fireIds' ? f.id::text)`;

// the watermark stops below the oldest open now fire, so 現在跑一次 still runs after resume
const open = `open as (
    select f.seq, f.body->>'cause' = 'now' as now from target as t
    join thread as f on f.person_id = $1 and f.kind = 'fire'
      and f.body->>'signalId' = t.id::text and f.seq > t.handled_seq
    where f.body->>'cause' <> 'now' or not ${reported}
  ),
  handled as (
    select max(o.seq) as top, count(*)::int as late from open as o
    where not o.now and not exists (select 1 from open as n where n.now and n.seq < o.seq)
  ),`;

export const resumeStatement = updateStatement("resume", {
  from: "state = 'paused'",
  before: open,
  set: `state = 'on', next_at = $9::timestamptz, cursor = coalesce($10::jsonb, cursor),
    handled_seq = coalesce((select top from handled), handled_seq)`,
  after: `late as (
      insert into thread (person_id, seq, id, kind, body)
      select $1, ${next} + 1, $11::uuid, 'report', jsonb_build_object('signalId', u.id,
        'title', u.title, 'fires', o.late, 'outcome', 'late', 'text', $12::text)
      from updated as u cross join handled as o
      where o.late > 0
      returning ${rowColumns}
    )`,
  late: `(select to_jsonb(l) from (select ${rowColumns} from thread
    where person_id = $1 and id = $11::uuid) as l)`,
});
