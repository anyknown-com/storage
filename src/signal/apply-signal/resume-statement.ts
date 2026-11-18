import { columns as rowColumns } from "../../thread/row";
import { next } from "./with-replay";
import { open, updateStatement } from "./update-statement";

export const resumeStatement = updateStatement("resume", {
  from: "state = 'paused'",
  before: open,
  set: `state = 'on', next_at = $9::timestamptz, cursor = coalesce($10::jsonb, cursor),
    handled_seq = coalesce((select top from open), handled_seq)`,
  after: `late as (
      insert into thread (person_id, seq, id, kind, body)
      select $1, ${next} + 1, $11::uuid, 'report', jsonb_build_object('signalId', u.id,
        'title', u.title, 'fires', o.late, 'outcome', 'late', 'text', '')
      from updated as u cross join open as o
      where o.late > 0
      returning ${rowColumns}
    )`,
  late: `(select to_jsonb(l) from (select ${rowColumns} from thread
    where person_id = $1 and id = $11::uuid) as l)`,
});
