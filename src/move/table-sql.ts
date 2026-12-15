import type { CountedTable } from "./moved-tables";

type TableSql = {
  table: string;
  owned: (row: string) => string;
  order: string;
  rows?: string;
  conflict?: string;
  skip?: (row: string) => string;
};

const ofPerson =
  (column = "person_id") =>
  (row: string) =>
    `${row}."${column}" = $1`;

const ofApp = (row: string) => `${row}.app_id in (select id from app where person_id = $1)`;

const withoutItem = `(select coalesce(json_agg(e::jsonb - 'item_id'), '[]') from json_array_elements($2::json) e)`;

// Local apps were never public, so a slug taken in the cloud can change.
const freeSlugs = `(select coalesce(json_agg(case
    when exists (select from app a where a.slug = e->>'slug' and a.id <> (e->>'id')::uuid)
    then jsonb_set(e, '{slug}', to_jsonb(left(e->>'slug', 31) || '-' || left(replace(e->>'id', '-', ''), 8)))
    else e end), '[]')
  from jsonb_array_elements($2::jsonb) e)`;

export const tableSql: Record<Exclude<CountedTable, "thread_item">, TableSql> = {
  sub_thread: { table: "sub_thread", owned: ofPerson(), order: "created_at, id" },
  sub_agent_run: { table: "sub_agent_run", owned: ofPerson(), order: "started_at, id" },
  thread: { table: "thread", owned: ofPerson(), order: "seq", rows: withoutItem },
  item: { table: "item", owned: ofPerson(), order: "id" },
  file: { table: "file", owned: ofPerson(), order: "id" },
  memory: { table: "memory", owned: ofPerson(), order: "seq, id" },
  memory_file: { table: "memory_file", owned: ofPerson(), order: "memory_id, file_id" },
  setting: { table: "setting", owned: ofPerson(), order: "name" },
  statement: { table: "statement", owned: ofPerson(), order: "created_at, id" },
  signal: { table: "signal", owned: ofPerson(), order: "id" },
  signal_runs: { table: "signal_runs", owned: ofPerson(), order: "started_at, id" },
  workspace: { table: "workspace", owned: ofPerson(), order: "scope" },
  usage: { table: "usage", owned: (row) => `${row}.owner = $1::text`, order: "day, kind" },
  voice_use: { table: "voice_use", owned: ofPerson(), order: "day, kind" },
  connection: { table: "connection", owned: ofPerson(), order: "provider" },
  app: { table: "app", owned: ofPerson(), order: "id", rows: freeSlugs },
  app_version: { table: "app_version", owned: ofApp, order: "app_id, version" },
  app_comment: { table: "app_comment", owned: ofApp, order: "app_id, id" },
  app_receipt: { table: "app_receipt", owned: ofPerson(), order: "frame_id" },
  app_viewer: { table: "app_viewer", owned: ofApp, order: "app_id, email" },
  search_snapshot: {
    table: "search_snapshot",
    owned: ofPerson(),
    order: "staged_at, key",
    conflict: "(person_id, key)",
    skip: (row) => `exists (select from search_snapshot s
      where s.person_id = $1 and s.staged_at = ${row}.staged_at and s.state = ${row}.state)`,
  },
  thread_subscription: { table: "thread_subscription", owned: ofPerson(), order: "id" },
  history_archive: { table: "history_archive", owned: ofPerson(), order: "epoch, id" },
  history_member: { table: "history_member", owned: ofPerson(), order: "epoch, id, ordinal" },
  note: { table: "note", owned: ofPerson(), order: "id" },
  note_change: { table: "note_change", owned: ofPerson(), order: "note_id, id" },
  note_save_receipt: {
    table: "note_save_receipt",
    owned: ofPerson(),
    order: "note_id, operation_id",
  },
  browser_saved_profile: { table: "browser_saved_profile", owned: ofPerson(), order: "id" },
  browser_saved_item: { table: "browser_saved_item", owned: ofPerson(), order: "profile_id, id" },
  browser_saved_op: { table: "browser_saved_op", owned: ofPerson(), order: "profile_id, op_id" },
  pass_item: { table: "pass_item", owned: ofPerson(), order: "id" },
  pass_value: { table: "pass_value", owned: ofPerson(), order: "item_id, field" },
  pass_grant: { table: "pass_grant", owned: ofPerson(), order: "id" },
  pass_use: { table: "pass_use", owned: ofPerson(), order: "goal_id, action_id" },
};
