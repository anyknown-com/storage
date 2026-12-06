import { columns as rowColumns } from "../../thread/row";
import { columns } from "../signal";
import { signalBody } from "./signal-body";
import { withReplay } from "./with-replay";

export const addStatement = withReplay(
  `added as (
    insert into signal (person_id, id, kind, title, summary, instruction, spec, scope, model,
      execution_mode, permission_mode, state, next_at, cursor, hook_hash, hook_secret, hook_iv,
      hook_key_id, revision)
    select $1, $6::uuid, $8::text, $9::text, $10::text, $11::text, $12::jsonb, $13::text,
      $14::jsonb, coalesce($21::text, 'sub_agent'), coalesce($22::text, 'auto'), 'on',
      $15::timestamptz, $16::jsonb, $17::text, $18::bytea, $19::bytea, $20::text,
      gen_random_uuid()
    where not exists (select 1 from known)
    returning ${columns}
  ),
  inserted as (
    insert into thread (person_id, seq, id, kind, run_id, model, body)
    select $1, thread_next_seq($1), $2, 'signal', $3, $4, ${signalBody("add", "a")}
    from added as a
    returning ${rowColumns}
  )`,
  "select i.*, to_jsonb(a) as signal, null::jsonb as late from inserted as i cross join added as a",
);
