import { noHook, open, updateStatement } from "./update-statement";

export const pauseStatement = updateStatement("pause", {
  from: "state = 'on'",
  set: "state = 'paused', next_at = null",
});

export const deleteStatement = updateStatement("delete", {
  from: "state <> 'deleted'",
  before: open,
  set: `state = 'deleted', next_at = null, ${noHook},
    handled_seq = coalesce((select top from open), handled_seq)`,
});

export const endStatement = updateStatement("end", {
  from: "state = 'on'",
  set: `state = 'ended', next_at = null, ${noHook}`,
});

export const rotateStatement = updateStatement("rotate", {
  from: "kind = 'hook' and state in ('on', 'paused')",
  set: "hook_hash = $9::text, hook_secret = $10::bytea, hook_iv = $11::bytea, hook_key_id = $12::text",
});
