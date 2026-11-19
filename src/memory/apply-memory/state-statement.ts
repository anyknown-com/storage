import { columns as rowColumns } from "../../thread/row";
import { columns, type MemoryState } from "../memory";
import { memoryBody } from "./memory-body";
import { withReplay } from "./with-replay";

export function stateStatement(
  action: "delete" | "restore",
  from: MemoryState,
  to: MemoryState,
): string {
  return withReplay(
    `target as (
      select id from memory
      where person_id = $1 and id = $6 and state = '${from}' and ($7::bigint is null or seq = $7)
        and not purge_pending and not exists (select 1 from known)
    ),
    updated as (
      update memory set state = '${to}', state_at = now(),
        seq = (select coalesce(max(seq), 0) + 1 from thread where person_id = $1)
      where person_id = $1 and id in (select id from target)
      returning ${columns}
    ),
    inserted as (
      insert into thread (person_id, seq, id, kind, item_id, run_id, model, body)
      select $1, u.seq, $2, 'memory', u."scopeId", $3, $4, ${memoryBody(action, "u", "$8")}
      from updated as u
      returning ${rowColumns}
    )`,
    "select i.*, to_jsonb(u) as memory from inserted as i cross join updated as u",
  );
}
