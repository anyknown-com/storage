import { frozenSeqs } from "../../purge/frozen/frozen-seqs";
import { columns as rowColumns } from "../../thread/row";
import { columns } from "../memory";
import { memoryBody } from "./memory-body";
import { withReplay } from "./with-replay";

export const addStatement = withReplay(
  `added as (
    insert into memory (person_id, id, scope_id, read, title, "when", body, source, agreed,
      always_seq, always_rev, scope_by, read_by, state, from_seq, seq, cite, category)
    select $1, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, 'live', $18,
      thread_next_seq($1), coalesce($20::boolean, true), $21
    where not exists (select 1 from known)
      and not exists (select from (${frozenSeqs}) as frozen where frozen.seq = $18)
    returning ${columns}
  ),
  attached as (
    insert into memory_file (person_id, memory_id, file_id, kind)
    select $1, a.id, (f->>'fileId')::uuid, f->>'kind'
    from added as a cross join jsonb_array_elements($19::jsonb) as f
  ),
  inserted as (
    insert into thread (person_id, seq, id, kind, item_id, run_id, model, body)
    select $1, a.seq, $2, 'memory', a."scopeId", $3, $4, ${memoryBody("add", "a", "$22")}
    from added as a
    returning ${rowColumns}
  )`,
  "select i.*, to_jsonb(a) as memory from inserted as i cross join added as a",
);
