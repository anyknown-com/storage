import type { Store } from "../../store";
import { openRows } from "../../thread/open-rows";
import { columns, type ThreadRow } from "../../thread/row";

// a paused or ended signal gives only its now fires, so 現在跑一次 runs it once without resuming
const select = `with open as (
    select f.* from thread as f
    join signal as s on s.person_id = f.person_id and s.id = (f.body->>'signalId')::uuid
    where f.person_id = $1 and f.kind = 'fire' and f.seq > s.handled_seq and s.state <> 'deleted'
      and (s.state = 'on' or f.body->>'cause' = 'now')
      and not (f.body->>'cause' = 'now' and exists (select 1 from thread as r
        where r.person_id = $1 and r.kind = 'report' and r.body->>'signalId' = s.id::text
          and r.body->'fireIds' ? f.id::text))
  )
  select ${columns} from open order by seq`;

export async function readOpenFires(store: Store, personId: string): Promise<ThreadRow[]> {
  return openRows(store, personId, await store.query<ThreadRow>(select, [personId]));
}
