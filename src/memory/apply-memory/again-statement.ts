import { columns as rowColumns } from "../../thread/row";
import { columns } from "../memory";
import { memoryBody } from "./memory-body";
import { withReplay } from "./with-replay";

export const againStatement = withReplay(
  `target as (
    select ${columns} from memory
    where person_id = $1 and id = $6 and state = 'live' and not purge_pending
      and not exists (select 1 from known)
  ),
  inserted as (
    insert into thread (person_id, seq, id, kind, item_id, run_id, model, body)
    select $1, (select coalesce(max(seq), 0) + 1 from thread where person_id = $1), $2, 'memory',
      t."scopeId", $3, $4, ${memoryBody("again", "t", "$7")}
    from target as t
    returning ${rowColumns}
  )`,
  "select i.*, to_jsonb(t) as memory from inserted as i cross join target as t",
);
