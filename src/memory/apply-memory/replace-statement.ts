import { frozenSeqs } from "../../purge/frozen/frozen-seqs";
import { columns as rowColumns } from "../../thread/row";
import { columns } from "../memory";
import { memoryBody } from "./memory-body";
import { withReplay } from "./with-replay";

export const replaceStatement = withReplay(
  `old as (
    select ${columns} from memory
    where person_id = $1 and id = $19 and state = 'live' and not purge_pending
      and not exists (select 1 from known)
  ),
  added as (
    insert into memory (person_id, id, scope_id, read, title, "when", body, links, source, agreed,
      always_seq, always_rev, scope_by, read_by, state, replaces, from_seq, seq)
    select $1, $6, $7, $8, $9, $10, $11, o.links, $12, $13, $14, $15, $16, $17, 'live', o.id, $18,
      (select coalesce(max(seq), 0) + 1 from thread where person_id = $1)
    from old as o
    where not exists (select from (${frozenSeqs}) as frozen where frozen.seq = $18)
    returning ${columns}
  ),
  retired as (
    update memory as m set state = 'replaced', replaced_by = a.id, seq = a.seq, state_at = now()
    from added as a
    where m.person_id = $1 and m.id = a.replaces
  ),
  copied as (
    insert into memory_file (person_id, memory_id, file_id, kind, added_at)
    select $1, a.id, f.file_id, f.kind, f.added_at
    from added as a join memory_file as f on f.person_id = $1 and f.memory_id = a.replaces
  ),
  inserted as (
    insert into thread (person_id, seq, id, kind, item_id, run_id, model, body)
    select $1, a.seq, $2, 'memory', a."scopeId", $3, $4, ${memoryBody("replace", "a", "$20")}
      || jsonb_build_object('replaces', jsonb_build_object('id', o.id, 'title', o.title))
    from added as a cross join old as o
    returning ${rowColumns}
  )`,
  "select i.*, to_jsonb(a) as memory from inserted as i cross join added as a",
);
