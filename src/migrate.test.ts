import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "./migrate";
import { migrations } from "./migrations";
import type { Query } from "./query";

const dir = new URL("../migrations/", import.meta.url);
const ann = "00000000-0000-0000-0000-000000000001";
const bob = "00000000-0000-0000-0000-000000000002";
const row = "00000000-0000-0000-0000-0000000000a1";
const other = "00000000-0000-0000-0000-0000000000a2";
const goal = "00000000-0000-0000-0000-0000000000b1";
const child = "00000000-0000-0000-0000-0000000000b2";

function database(): Query {
  const db = new PGlite();

  return async <Row>(sql: string, params?: unknown[]) => (await db.query<Row>(sql, params)).rows;
}

async function applyFirst(query: Query, count: number) {
  await applyOnly(
    query,
    migrations.slice(0, count).map(({ name }) => name),
  );
}

async function applyOnly(query: Query, names: string[]) {
  await query(
    "create table migration (name text primary key, applied_at timestamptz not null default now())",
  );

  for (const { name, sql } of migrations.filter((migration) => names.includes(migration.name))) {
    for (const statement of sql.split(/;\s*$/m).filter((part) => part.trim())) {
      await query(statement);
    }

    await query("insert into migration (name) values ($1)", [name]);
  }
}

async function withPeople(): Promise<Query> {
  const query = database();

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2), ($3, $4)", [
    ann,
    "ann@example.com",
    bob,
    "bob@example.com",
  ]);

  return query;
}

async function insertRow(
  query: Query,
  person: string,
  seq: number,
  id: string,
  itemId: string | null = null,
) {
  await query(
    "insert into thread (person_id, seq, id, kind, item_id, body) values ($1, $2, $3, $4, $5, $6)",
    [person, seq, id, "input", itemId, { text: "hi" }],
  );
}

type ItemFields = { parentId?: string; goal?: boolean; dueDate?: string };

async function insertItem(
  query: Query,
  person: string,
  id: string,
  seq: number,
  { parentId, goal: isGoal = false, dueDate }: ItemFields = {},
) {
  await query(
    `insert into item (person_id, id, parent_id, goal, title, owner, state, priority, due_date,
       rank, seq, state_at)
     values ($1, $2, $3, $4, 'plan the trip', 'ai', 'todo', 'normal', $5, 'a0', $6, now())`,
    [person, id, parentId ?? null, isGoal, dueDate ?? null, seq],
  );
}

async function insertApp(query: Query, id: string, version: number, shared: number | null) {
  await query(
    `insert into app (id, person_id, slug, title, version, shared_version)
     values ($1, $2, 'loop-flow', 'loop', $3, $4)`,
    [id, ann, version, shared],
  );
}

describe("migrate", () => {
  it("keeps src/migrations.ts equal to migrations/*.sql", async () => {
    const files = (await readdir(dir)).filter((file) => file.endsWith(".sql")).toSorted();

    const fromFiles = await Promise.all(
      files.map(async (file) => ({
        name: file.replace(/\.sql$/, ""),
        sql: await readFile(new URL(file, dir), "utf8"),
      })),
    );

    expect(migrations).toEqual(fromFiles);
  });

  it("applies every migration on an empty database, then does nothing", async () => {
    const query = database();

    expect(await migrate(query)).toEqual([
      "0001_thread",
      "0002_auth",
      "0003_outline",
      "0004_setting",
      "0005_thread_kind",
      "0006_connection",
      "0007_file",
      "0008_workspace",
      "0010_memory",
      "0011_signal",
      "0012_app",
      "0013_voice_use",
      "0015_release",
      "0019_pass",
      "0020_app_slug_hold",
      "0021_app_version_shared_at",
      "0022_person_key",
      "0023_file_markers",
      "0024_sweep_state",
      "0025_auth_rows_unreadable",
      "0026_app_comment_text_sealed",
      "0027_app_slug_hold_outlives_person",
      "0028_thread_seq_floor",
      "0029_purge_epoch",
      "0030_search_snapshot",
      "0031_pending_bytes_upload_id",
      "0032_search_over_purge_epoch",
      "0033_connection_no_secret",
      "0034_connection_paths",
      "0035_person_importing",
      "0036_device",
      "0037_statement",
      "0038_thread_no_permission",
      "0039_thread_subscription",
      "0040_import_budget",
      "0041_long_use_indexes",
      "0042_history_archive",
      "0043_orphan_seen",
      "0044_thread_run",
      "0045_sub_thread",
      "0046_memory_cite_category",
      "0047_note",
      "0048_signal_runs",
      "0049_pass_fill",
      "0050_move_functions",
      "0051_feedback",
      "0052_feedback_pulls",
      "0053_feedback_ready",
      "0054_pass_device_key",
      "0055_feedback_deploy",
      "0056_app_comment_fixed_in_version",
      "0057_note_trash",
      "0058_app_comment_fix_history",
      "0059_browser_saved",
      "0060_note_save_receipt",
      "0061_passkey_vault",
      "0062_run_checkpoint",
      "0063_apns_device",
      "0064_passkey_device_name",
    ]);
    expect(await migrate(query)).toEqual([]);
    expect(await query("select name from migration order by name")).toEqual([
      { name: "0001_thread" },
      { name: "0002_auth" },
      { name: "0003_outline" },
      { name: "0004_setting" },
      { name: "0005_thread_kind" },
      { name: "0006_connection" },
      { name: "0007_file" },
      { name: "0008_workspace" },
      { name: "0010_memory" },
      { name: "0011_signal" },
      { name: "0012_app" },
      { name: "0013_voice_use" },
      { name: "0015_release" },
      { name: "0019_pass" },
      { name: "0020_app_slug_hold" },
      { name: "0021_app_version_shared_at" },
      { name: "0022_person_key" },
      { name: "0023_file_markers" },
      { name: "0024_sweep_state" },
      { name: "0025_auth_rows_unreadable" },
      { name: "0026_app_comment_text_sealed" },
      { name: "0027_app_slug_hold_outlives_person" },
      { name: "0028_thread_seq_floor" },
      { name: "0029_purge_epoch" },
      { name: "0030_search_snapshot" },
      { name: "0031_pending_bytes_upload_id" },
      { name: "0032_search_over_purge_epoch" },
      { name: "0033_connection_no_secret" },
      { name: "0034_connection_paths" },
      { name: "0035_person_importing" },
      { name: "0036_device" },
      { name: "0037_statement" },
      { name: "0038_thread_no_permission" },
      { name: "0039_thread_subscription" },
      { name: "0040_import_budget" },
      { name: "0041_long_use_indexes" },
      { name: "0042_history_archive" },
      { name: "0043_orphan_seen" },
      { name: "0044_thread_run" },
      { name: "0045_sub_thread" },
      { name: "0046_memory_cite_category" },
      { name: "0047_note" },
      { name: "0048_signal_runs" },
      { name: "0049_pass_fill" },
      { name: "0050_move_functions" },
      { name: "0051_feedback" },
      { name: "0052_feedback_pulls" },
      { name: "0053_feedback_ready" },
      { name: "0054_pass_device_key" },
      { name: "0055_feedback_deploy" },
      { name: "0056_app_comment_fixed_in_version" },
      { name: "0057_note_trash" },
      { name: "0058_app_comment_fix_history" },
      { name: "0059_browser_saved" },
      { name: "0060_note_save_receipt" },
      { name: "0061_passkey_vault" },
      { name: "0062_run_checkpoint" },
      { name: "0063_apns_device" },
      { name: "0064_passkey_device_name" },
    ]);
  });

  it("applies only 0005_thread_kind and later on a database that has 0001 to 0004", async () => {
    const query = database();

    await applyFirst(query, 4);

    expect(await migrate(query)).toEqual([
      "0005_thread_kind",
      "0006_connection",
      "0007_file",
      "0008_workspace",
      "0010_memory",
      "0011_signal",
      "0012_app",
      "0013_voice_use",
      "0015_release",
      "0019_pass",
      "0020_app_slug_hold",
      "0021_app_version_shared_at",
      "0022_person_key",
      "0023_file_markers",
      "0024_sweep_state",
      "0025_auth_rows_unreadable",
      "0026_app_comment_text_sealed",
      "0027_app_slug_hold_outlives_person",
      "0028_thread_seq_floor",
      "0029_purge_epoch",
      "0030_search_snapshot",
      "0031_pending_bytes_upload_id",
      "0032_search_over_purge_epoch",
      "0033_connection_no_secret",
      "0034_connection_paths",
      "0035_person_importing",
      "0036_device",
      "0037_statement",
      "0038_thread_no_permission",
      "0039_thread_subscription",
      "0040_import_budget",
      "0041_long_use_indexes",
      "0042_history_archive",
      "0043_orphan_seen",
      "0044_thread_run",
      "0045_sub_thread",
      "0046_memory_cite_category",
      "0047_note",
      "0048_signal_runs",
      "0049_pass_fill",
      "0050_move_functions",
      "0051_feedback",
      "0052_feedback_pulls",
      "0053_feedback_ready",
      "0054_pass_device_key",
      "0055_feedback_deploy",
      "0056_app_comment_fixed_in_version",
      "0057_note_trash",
      "0058_app_comment_fix_history",
      "0059_browser_saved",
      "0060_note_save_receipt",
      "0061_passkey_vault",
      "0062_run_checkpoint",
      "0063_apns_device",
      "0064_passkey_device_name",
    ]);
    expect(await query("select indexdef from pg_indexes where indexname = 'thread_kind'")).toEqual([
      { indexdef: "CREATE INDEX thread_kind ON public.thread USING btree (person_id, kind, seq)" },
    ]);
  });

  it("applies only 0008_workspace and later on a database that has 0001 to 0007", async () => {
    const query = database();

    await applyFirst(query, 7);

    expect(await migrate(query)).toEqual([
      "0008_workspace",
      "0010_memory",
      "0011_signal",
      "0012_app",
      "0013_voice_use",
      "0015_release",
      "0019_pass",
      "0020_app_slug_hold",
      "0021_app_version_shared_at",
      "0022_person_key",
      "0023_file_markers",
      "0024_sweep_state",
      "0025_auth_rows_unreadable",
      "0026_app_comment_text_sealed",
      "0027_app_slug_hold_outlives_person",
      "0028_thread_seq_floor",
      "0029_purge_epoch",
      "0030_search_snapshot",
      "0031_pending_bytes_upload_id",
      "0032_search_over_purge_epoch",
      "0033_connection_no_secret",
      "0034_connection_paths",
      "0035_person_importing",
      "0036_device",
      "0037_statement",
      "0038_thread_no_permission",
      "0039_thread_subscription",
      "0040_import_budget",
      "0041_long_use_indexes",
      "0042_history_archive",
      "0043_orphan_seen",
      "0044_thread_run",
      "0045_sub_thread",
      "0046_memory_cite_category",
      "0047_note",
      "0048_signal_runs",
      "0049_pass_fill",
      "0050_move_functions",
      "0051_feedback",
      "0052_feedback_pulls",
      "0053_feedback_ready",
      "0054_pass_device_key",
      "0055_feedback_deploy",
      "0056_app_comment_fixed_in_version",
      "0057_note_trash",
      "0058_app_comment_fix_history",
      "0059_browser_saved",
      "0060_note_save_receipt",
      "0061_passkey_vault",
      "0062_run_checkpoint",
      "0063_apns_device",
      "0064_passkey_device_name",
    ]);
    expect(
      await query("select indexdef from pg_indexes where indexname = 'thread_action'"),
    ).toEqual([
      {
        indexdef:
          "CREATE INDEX thread_action ON public.thread USING btree (person_id, ((body ->> 'actionId'::text)), seq DESC) WHERE (kind = 'action'::text)",
      },
    ]);
  });

  it("applies only 0010_memory and later on a database that has 0001 to 0008", async () => {
    const query = database();

    await applyFirst(query, 8);

    expect(await migrate(query)).toEqual([
      "0010_memory",
      "0011_signal",
      "0012_app",
      "0013_voice_use",
      "0015_release",
      "0019_pass",
      "0020_app_slug_hold",
      "0021_app_version_shared_at",
      "0022_person_key",
      "0023_file_markers",
      "0024_sweep_state",
      "0025_auth_rows_unreadable",
      "0026_app_comment_text_sealed",
      "0027_app_slug_hold_outlives_person",
      "0028_thread_seq_floor",
      "0029_purge_epoch",
      "0030_search_snapshot",
      "0031_pending_bytes_upload_id",
      "0032_search_over_purge_epoch",
      "0033_connection_no_secret",
      "0034_connection_paths",
      "0035_person_importing",
      "0036_device",
      "0037_statement",
      "0038_thread_no_permission",
      "0039_thread_subscription",
      "0040_import_budget",
      "0041_long_use_indexes",
      "0042_history_archive",
      "0043_orphan_seen",
      "0044_thread_run",
      "0045_sub_thread",
      "0046_memory_cite_category",
      "0047_note",
      "0048_signal_runs",
      "0049_pass_fill",
      "0050_move_functions",
      "0051_feedback",
      "0052_feedback_pulls",
      "0053_feedback_ready",
      "0054_pass_device_key",
      "0055_feedback_deploy",
      "0056_app_comment_fixed_in_version",
      "0057_note_trash",
      "0058_app_comment_fix_history",
      "0059_browser_saved",
      "0060_note_save_receipt",
      "0061_passkey_vault",
      "0062_run_checkpoint",
      "0063_apns_device",
      "0064_passkey_device_name",
    ]);
    expect(
      await query("select indexdef from pg_indexes where indexname = 'thread_memory_opened'"),
    ).toEqual([
      {
        indexdef:
          "CREATE INDEX thread_memory_opened ON public.thread USING gin ((((body -> 'read'::text) -> 'opened'::text))) WHERE (kind = ANY (ARRAY['response'::text, 'result'::text]))",
      },
    ]);
  });

  it("applies only 0012_app and later on a database that has 0001 to 0011", async () => {
    const query = database();

    await applyFirst(query, 10);

    expect(await migrate(query)).toEqual([
      "0012_app",
      "0013_voice_use",
      "0015_release",
      "0019_pass",
      "0020_app_slug_hold",
      "0021_app_version_shared_at",
      "0022_person_key",
      "0023_file_markers",
      "0024_sweep_state",
      "0025_auth_rows_unreadable",
      "0026_app_comment_text_sealed",
      "0027_app_slug_hold_outlives_person",
      "0028_thread_seq_floor",
      "0029_purge_epoch",
      "0030_search_snapshot",
      "0031_pending_bytes_upload_id",
      "0032_search_over_purge_epoch",
      "0033_connection_no_secret",
      "0034_connection_paths",
      "0035_person_importing",
      "0036_device",
      "0037_statement",
      "0038_thread_no_permission",
      "0039_thread_subscription",
      "0040_import_budget",
      "0041_long_use_indexes",
      "0042_history_archive",
      "0043_orphan_seen",
      "0044_thread_run",
      "0045_sub_thread",
      "0046_memory_cite_category",
      "0047_note",
      "0048_signal_runs",
      "0049_pass_fill",
      "0050_move_functions",
      "0051_feedback",
      "0052_feedback_pulls",
      "0053_feedback_ready",
      "0054_pass_device_key",
      "0055_feedback_deploy",
      "0056_app_comment_fixed_in_version",
      "0057_note_trash",
      "0058_app_comment_fix_history",
      "0059_browser_saved",
      "0060_note_save_receipt",
      "0061_passkey_vault",
      "0062_run_checkpoint",
      "0063_apns_device",
      "0064_passkey_device_name",
    ]);
    expect(
      await query<{ table_name: string }>(
        `select table_name from information_schema.tables
         where table_schema = 'public' and table_name like 'app%' order by table_name`,
      ),
    ).toEqual([
      { table_name: "app" },
      { table_name: "app_comment" },
      { table_name: "app_receipt" },
      { table_name: "app_report" },
      { table_name: "app_slug_hold" },
      { table_name: "app_version" },
      { table_name: "app_viewer" },
    ]);
  });

  it("applies only 0011_signal and later on a database that has 0012_app", async () => {
    const query = database();

    await applyOnly(
      query,
      migrations
        .map(({ name }) => name)
        .filter(
          (name) =>
            ![
              "0011_signal",
              "0013_voice_use",
              "0015_release",
              "0020_app_slug_hold",
              "0027_app_slug_hold_outlives_person",
              "0028_thread_seq_floor",
              "0029_purge_epoch",
              "0030_search_snapshot",
              "0031_pending_bytes_upload_id",
              "0032_search_over_purge_epoch",
              "0033_connection_no_secret",
              "0034_connection_paths",
              "0035_person_importing",
              "0036_device",
              "0037_statement",
              "0038_thread_no_permission",
              "0039_thread_subscription",
              "0040_import_budget",
              "0040_import_budget",
              "0041_long_use_indexes",
              "0042_history_archive",
              "0043_orphan_seen",
              "0044_thread_run",
              "0045_sub_thread",
              "0046_memory_cite_category",
              "0047_note",
              "0048_signal_runs",
              "0049_pass_fill",
              "0050_move_functions",
              "0051_feedback",
              "0052_feedback_pulls",
              "0053_feedback_ready",
              "0054_pass_device_key",
              "0055_feedback_deploy",
              "0056_app_comment_fixed_in_version",
              "0057_note_trash",
              "0058_app_comment_fix_history",
              "0059_browser_saved",
              "0060_note_save_receipt",
              "0061_passkey_vault",
              "0062_run_checkpoint",
              "0063_apns_device",
              "0064_passkey_device_name",
            ].includes(name),
        ),
    );

    expect(await migrate(query)).toEqual([
      "0011_signal",
      "0013_voice_use",
      "0015_release",
      "0020_app_slug_hold",
      "0027_app_slug_hold_outlives_person",
      "0028_thread_seq_floor",
      "0029_purge_epoch",
      "0030_search_snapshot",
      "0031_pending_bytes_upload_id",
      "0032_search_over_purge_epoch",
      "0033_connection_no_secret",
      "0034_connection_paths",
      "0035_person_importing",
      "0036_device",
      "0037_statement",
      "0038_thread_no_permission",
      "0039_thread_subscription",
      "0040_import_budget",
      "0041_long_use_indexes",
      "0042_history_archive",
      "0043_orphan_seen",
      "0044_thread_run",
      "0045_sub_thread",
      "0046_memory_cite_category",
      "0047_note",
      "0048_signal_runs",
      "0049_pass_fill",
      "0050_move_functions",
      "0051_feedback",
      "0052_feedback_pulls",
      "0053_feedback_ready",
      "0054_pass_device_key",
      "0055_feedback_deploy",
      "0056_app_comment_fixed_in_version",
      "0057_note_trash",
      "0058_app_comment_fix_history",
      "0059_browser_saved",
      "0060_note_save_receipt",
      "0061_passkey_vault",
      "0062_run_checkpoint",
      "0063_apns_device",
      "0064_passkey_device_name",
    ]);
    expect(await migrate(query)).toEqual([]);
    expect(
      await query<{ indexname: string }>(
        `select indexname from pg_indexes
         where indexname in ('signal_next', 'thread_report_signal') order by indexname`,
      ),
    ).toEqual([{ indexname: "signal_next" }, { indexname: "thread_report_signal" }]);
    expect(
      await query(
        `select data_type from information_schema.columns
         where table_name = 'item' and column_name = 'origin'`,
      ),
    ).toEqual([{ data_type: "jsonb" }]);
  });

  it("applies only 0013_voice_use on a database that already has 0015_release", async () => {
    const query = database();

    await applyOnly(
      query,
      migrations.map(({ name }) => name).filter((name) => name !== "0013_voice_use"),
    );

    expect(await migrate(query)).toEqual(["0013_voice_use"]);
    expect(await migrate(query)).toEqual([]);
    expect(await query("select person_id, day, kind, amount from voice_use")).toEqual([]);
  });

  it("applies only 0013_voice_use and 0015_release on a database that has 0001 to 0012", async () => {
    const query = database();

    await applyFirst(query, 11);

    expect(await migrate(query)).toEqual([
      "0013_voice_use",
      "0015_release",
      "0019_pass",
      "0020_app_slug_hold",
      "0021_app_version_shared_at",
      "0022_person_key",
      "0023_file_markers",
      "0024_sweep_state",
      "0025_auth_rows_unreadable",
      "0026_app_comment_text_sealed",
      "0027_app_slug_hold_outlives_person",
      "0028_thread_seq_floor",
      "0029_purge_epoch",
      "0030_search_snapshot",
      "0031_pending_bytes_upload_id",
      "0032_search_over_purge_epoch",
      "0033_connection_no_secret",
      "0034_connection_paths",
      "0035_person_importing",
      "0036_device",
      "0037_statement",
      "0038_thread_no_permission",
      "0039_thread_subscription",
      "0040_import_budget",
      "0041_long_use_indexes",
      "0042_history_archive",
      "0043_orphan_seen",
      "0044_thread_run",
      "0045_sub_thread",
      "0046_memory_cite_category",
      "0047_note",
      "0048_signal_runs",
      "0049_pass_fill",
      "0050_move_functions",
      "0051_feedback",
      "0052_feedback_pulls",
      "0053_feedback_ready",
      "0054_pass_device_key",
      "0055_feedback_deploy",
      "0056_app_comment_fixed_in_version",
      "0057_note_trash",
      "0058_app_comment_fix_history",
      "0059_browser_saved",
      "0060_note_save_receipt",
      "0061_passkey_vault",
      "0062_run_checkpoint",
      "0063_apns_device",
      "0064_passkey_device_name",
    ]);
    expect(await migrate(query)).toEqual([]);
    expect(
      await query<{ table_name: string }>(
        `select table_name from information_schema.tables
         where table_schema = 'public'
           and table_name in ('usage', 'pending_bytes', 'purge_job', 'app_report', 'push_subscription')
         order by table_name`,
      ),
    ).toEqual([
      { table_name: "app_report" },
      { table_name: "pending_bytes" },
      { table_name: "purge_job" },
      { table_name: "push_subscription" },
      { table_name: "usage" },
    ]);
    expect(
      await query<{ table_name: string; column_name: string }>(
        `select table_name, column_name from information_schema.columns
         where table_schema = 'public'
           and column_name in ('plan', 'plan_until', 'terms_version', 'terms_at', 'deleting_at',
             'auth_user_id', 'purge_pending', 'taken_down_at', 'taken_down_reason', 'bytes')
           and table_name in ('person', 'file', 'memory', 'signal', 'app', 'workspace')
         order by table_name, column_name`,
      ),
    ).toEqual([
      { table_name: "app", column_name: "purge_pending" },
      { table_name: "app", column_name: "taken_down_at" },
      { table_name: "app", column_name: "taken_down_reason" },
      { table_name: "file", column_name: "purge_pending" },
      { table_name: "memory", column_name: "purge_pending" },
      { table_name: "person", column_name: "auth_user_id" },
      { table_name: "person", column_name: "deleting_at" },
      { table_name: "person", column_name: "plan" },
      { table_name: "person", column_name: "plan_until" },
      { table_name: "person", column_name: "terms_at" },
      { table_name: "person", column_name: "terms_version" },
      { table_name: "signal", column_name: "purge_pending" },
      { table_name: "workspace", column_name: "bytes" },
    ]);
  });

  it("gives a new person the free plan and refuses an unknown plan and a duplicate auth user", async () => {
    const query = await withPeople();

    expect(await query("select plan from person where id = $1", [ann])).toEqual([{ plan: "free" }]);
    await expect(query("update person set plan = 'gold' where id = $1", [ann])).rejects.toThrow(
      /person_plan_known/,
    );
    await query("update person set auth_user_id = 'u1' where id = $1", [ann]);
    await expect(
      query("update person set auth_user_id = 'u1' where id = $1", [bob]),
    ).rejects.toThrow(/person_auth_user_id_key/);
  });

  it("opens Pass for a person until deleting_at is set, and refuses an unknown person", async () => {
    const query = await withPeople();

    await expect(query("select pass_person_open($1)", [ann])).resolves.toEqual([
      { pass_person_open: "" },
    ]);
    await query("update person set deleting_at = now() where id = $1", [ann]);
    await expect(query("select pass_person_open($1)", [ann])).rejects.toThrow(/pass_person_closed/);
    await expect(query("select pass_person_open($1)", [row])).rejects.toThrow(/pass_person_closed/);
  });

  it("refuses an unknown Pass use state and a provision use without its with item", async () => {
    const query = await withPeople();

    await query(
      `insert into pass_item (person_id, id, revision, key_id, iv, card, name_key)
       values ($1, $2, 1, 'k1', '\\x00', '\\x01', '\\x01')`,
      [ann, row],
    );

    const use = (kind: string, state: string) =>
      query(
        `insert into pass_use (person_id, goal_id, action_id, item_id, revision, field, kind,
           arguments, state)
         values ($1, $2, gen_random_uuid(), $3, 1, 'password', $4, '{}', $5)`,
        [ann, goal, row, kind, state],
      );

    await use("auth", "proposed");
    await expect(use("auth", "sent")).rejects.toThrow(/pass_use_state_known/);
    await expect(use("provision", "proposed")).rejects.toThrow(/pass_use_with_for_provision/);
  });

  it("keeps a file empty exactly when purged, and a loss report only with a loss", async () => {
    const query = await withPeople();

    await query("insert into file (person_id, id, purged_at) values ($1, $2, now())", [ann, row]);
    await expect(
      query("insert into file (person_id, id) values ($1, $2)", [ann, other]),
    ).rejects.toThrow(/file_purged_empty/);
    await expect(
      query(
        `insert into file (person_id, id, name, key, media_type, size, purged_at)
         values ($1, $2, 'a.txt', 'k', 'text/plain', 1, now())`,
        [ann, other],
      ),
    ).rejects.toThrow(/file_purged_empty/);
    await expect(
      query("update file set lost_reported_at = now() where id = $1", [row]),
    ).rejects.toThrow(/file_reported_lost/);
  });

  it("refuses negative usage, empty pending bytes and a takedown without a reason", async () => {
    const query = await withPeople();

    await expect(
      query(
        "insert into usage (owner, day, kind, amount) values ('platform', '2026-11-19', 'spend', -1)",
      ),
    ).rejects.toThrow(/usage_amount_not_negative/);
    await expect(
      query("insert into pending_bytes (person_id, key, bytes) values ($1, 'k', 0)", [ann]),
    ).rejects.toThrow(/pending_bytes_positive/);
    await insertApp(query, row, 1, null);
    await expect(
      query("update app set taken_down_at = now() where id = $1", [row]),
    ).rejects.toThrow(/app_taken_down_has_reason/);
  });

  it("stores a connection without a secret only for a Claude subscription", async () => {
    const query = await withPeople();

    const connect = (provider: string, method: string, secret: Uint8Array | null) =>
      query(
        `insert into connection (person_id, provider, method, secret, iv, key_id, revision, hint,
           state, models, checked_at)
         values ($1, $2, $3, $4, $4, $5, gen_random_uuid(), '', 'ok', '[]', now())`,
        [ann, provider, method, secret, secret && "k1"],
      );

    await connect("claude", "subscription", null);
    await connect("gemini", "key", new Uint8Array([1]));
    await expect(connect("anthropic", "key", null)).rejects.toThrow(
      /connection_no_secret_only_claude_subscription/,
    );
    await expect(connect("chatgpt", "subscription", null)).rejects.toThrow(
      /connection_no_secret_only_claude_subscription/,
    );
    await expect(
      query("update connection set iv = null where provider = 'gemini'"),
    ).rejects.toThrow(/connection_no_secret_only_claude_subscription/);
  });

  it("runs a connection on the Mac only for a Claude subscription", async () => {
    const query = await withPeople();

    const connect = (provider: string, method: string, mac: boolean) =>
      query(
        `insert into connection (person_id, provider, method, secret, iv, key_id, revision, hint,
           state, models, checked_at, mac)
         values ($1, $2, $3, '\\x01', '\\x01', 'k1', gen_random_uuid(), '', 'ok', '[]', now(), $4)`,
        [ann, provider, method, mac],
      );

    await connect("claude", "subscription", true);
    await connect("gemini", "key", false);
    expect(await query("select provider, cloud, mac from connection order by provider")).toEqual([
      { provider: "claude", cloud: true, mac: true },
      { provider: "gemini", cloud: true, mac: false },
    ]);
    await expect(connect("anthropic", "key", true)).rejects.toThrow(
      /connection_mac_only_claude_subscription/,
    );
    await expect(connect("chatgpt", "subscription", true)).rejects.toThrow(
      /connection_mac_only_claude_subscription/,
    );
    await expect(
      query("update connection set mac = true where provider = 'gemini'"),
    ).rejects.toThrow(/connection_mac_only_claude_subscription/);
    await expect(
      query("update connection set method = 'key' where provider = 'claude'"),
    ).rejects.toThrow(/connection_mac_only_claude_subscription/);
  });

  it("marks only the shared version of each app as shared when it adds shared_at", async () => {
    const query = database();

    await applyOnly(
      query,
      migrations.map(({ name }) => name).filter((name) => name !== "0021_app_version_shared_at"),
    );
    await query("insert into person (id, email) values ($1, $2)", [ann, "ann@example.com"]);
    await insertApp(query, row, 3, 2);
    await query(
      `insert into app_version (app_id, version, manifest, note)
       select $1, n, '{}', '' from generate_series(1, 3) as n`,
      [row],
    );

    expect(await migrate(query)).toEqual(["0021_app_version_shared_at"]);
    expect(
      await query(
        "select version, shared_at is not null as shared from app_version order by version",
      ),
    ).toEqual([
      { version: 1, shared: false },
      { version: 2, shared: true },
      { version: 3, shared: false },
    ]);
  });

  it("refuses a shared version after the newest and a duplicate slug", async () => {
    const query = await withPeople();

    await expect(insertApp(query, row, 1, 2)).rejects.toThrow(/app_shared_not_after_newest/);
    await insertApp(query, row, 2, 2);
    await expect(insertApp(query, other, 1, null)).rejects.toThrow(/app_slug_key/);
  });

  it("clears the stored Google tokens and the outstanding sign-in codes when it adds 0025", async () => {
    const query = database();

    await applyOnly(
      query,
      migrations.map(({ name }) => name).filter((name) => name !== "0025_auth_rows_unreadable"),
    );
    await query(
      `insert into "user" (id, name, email, "emailVerified") values ('u', 'Me', 'me@example.com', true)`,
    );
    await query(
      `insert into "account" (id, "accountId", "providerId", "userId", "accessToken", "refreshToken", "idToken", "updatedAt")
       values ('a', 'g', 'google', 'u', 'access', 'refresh', 'id', now())`,
    );
    await query(
      `insert into "verification" (id, identifier, value, "expiresAt") values
       ('code', 'sign-in-otp-me@example.com', 'hash:0', now()),
       ('token', 'one-time-token:abc', 'session', now()),
       ('desktop', 'desktop-attempt:state', 'verifier', now())`,
    );

    expect(await migrate(query)).toEqual(["0025_auth_rows_unreadable"]);
    expect(
      await query(`select "providerId", "accessToken", "refreshToken", "idToken" from "account"`),
    ).toEqual([{ providerId: "google", accessToken: null, refreshToken: null, idToken: null }]);
    expect(await query(`select id from "verification"`)).toEqual([{ id: "desktop" }]);
  });

  it("creates the Better Auth tables with their columns", async () => {
    const query = database();

    await migrate(query);

    const columns = await query<{ table_name: string; column_name: string }>(
      `select table_name, column_name from information_schema.columns
       where table_schema = 'public' and table_name in ('user', 'session', 'account', 'verification')
       order by table_name, ordinal_position`,
    );

    const names = (table: string) =>
      columns.filter((column) => column.table_name === table).map((column) => column.column_name);

    expect(names("user")).toEqual([
      "id",
      "name",
      "email",
      "emailVerified",
      "image",
      "createdAt",
      "updatedAt",
    ]);
    expect(names("session")).toEqual([
      "id",
      "expiresAt",
      "token",
      "createdAt",
      "updatedAt",
      "ipAddress",
      "userAgent",
      "userId",
    ]);
    expect(names("account")).toEqual([
      "id",
      "accountId",
      "providerId",
      "userId",
      "accessToken",
      "refreshToken",
      "idToken",
      "accessTokenExpiresAt",
      "refreshTokenExpiresAt",
      "scope",
      "password",
      "createdAt",
      "updatedAt",
    ]);
    expect(names("verification")).toEqual([
      "id",
      "identifier",
      "value",
      "expiresAt",
      "createdAt",
      "updatedAt",
    ]);
  });

  it("enforces the person and thread keys", async () => {
    const query = database();

    await migrate(query);
    await query("insert into person (id, email) values ($1, $2), ($3, $4)", [
      ann,
      "ann@example.com",
      bob,
      "bob@example.com",
    ]);
    await expect(
      query("insert into person (id, email) values ($1, $2)", [row, "ann@example.com"]),
    ).rejects.toThrow(/unique/);

    await insertRow(query, ann, 1, row);
    await expect(insertRow(query, ann, 1, other)).rejects.toThrow(/thread_pkey/);
    await expect(insertRow(query, ann, 2, row)).rejects.toThrow(/thread_person_id_id_key/);
    await insertRow(query, bob, 1, row);

    expect(await query("select count(*)::int as n from thread")).toEqual([{ n: 2 }]);
  });

  it("stores an item and its outline row in one statement", async () => {
    const query = await withPeople();

    await query(
      `with added as (
         insert into thread (person_id, seq, id, kind, item_id, body)
         values ($1, 1, $2, 'outline', $3, '{}')
         returning person_id, seq, item_id
       )
       insert into item (person_id, id, goal, title, owner, state, priority, rank, seq, state_at)
       select person_id, item_id, true, 'trip', 'person', 'todo', 'normal', 'a0', seq, now()
       from added`,
      [ann, row, goal],
    );

    expect(await query("select id, seq::int as seq, said from item")).toEqual([
      { id: goal, seq: 1, said: [] },
    ]);
  });

  it("refuses an item whose seq is not a thread row of that person", async () => {
    const query = await withPeople();

    await insertRow(query, bob, 1, row);

    await expect(insertItem(query, ann, goal, 1)).rejects.toThrow(/item_person_id_seq_fkey/);
    await insertItem(query, bob, goal, 1);
  });

  it("refuses a goal with a parent", async () => {
    const query = await withPeople();

    await insertRow(query, ann, 1, row);
    await insertItem(query, ann, goal, 1, { goal: true });

    await expect(insertItem(query, ann, child, 1, { parentId: goal, goal: true })).rejects.toThrow(
      /item_check/,
    );
    await insertItem(query, ann, child, 1, { parentId: goal });
  });

  it("refuses a date that is not a local day or a local day and time", async () => {
    const query = await withPeople();

    await insertRow(query, ann, 1, row);

    for (const dueDate of [
      "2026-11-16 15:00",
      "2026-11-16T15:00:00",
      "2026-11-16T15:00+08:00",
      "16/11/2026",
      "",
    ]) {
      await expect(insertItem(query, ann, goal, 1, { dueDate })).rejects.toThrow(
        /item_due_date_check/,
      );
    }

    await insertItem(query, ann, goal, 1, { dueDate: "2026-11-16" });
    await insertItem(query, ann, child, 1, { dueDate: "2026-11-16T15:00" });
  });

  it("refuses a child whose parent belongs to another person", async () => {
    const query = await withPeople();

    await insertRow(query, ann, 1, row);
    await insertRow(query, bob, 1, row);
    await insertItem(query, bob, goal, 1, { goal: true });

    await expect(insertItem(query, ann, child, 1, { parentId: goal })).rejects.toThrow(
      /item_person_id_parent_id_fkey/,
    );
    await insertItem(query, bob, child, 1, { parentId: goal });
  });

  it("refuses a thread row whose item_id is not an item of that person", async () => {
    const query = await withPeople();

    await insertRow(query, ann, 1, row);
    await insertRow(query, bob, 1, row);
    await insertItem(query, bob, goal, 1);

    await expect(insertRow(query, ann, 2, other, goal)).rejects.toThrow(
      /thread_person_id_item_id_fkey/,
    );
    await insertRow(query, bob, 2, other, goal);
  });

  it("0036 gives every scope that has a workspace a cloud environment row", async () => {
    const query = database();

    await applyFirst(
      query,
      migrations.findIndex((entry) => entry.name === "0036_device"),
    );
    await query("insert into person (id, email) values ($1, 'ann@example.com')", [ann]);
    await query(
      "insert into workspace (person_id, scope, revision) values ($1, $2, gen_random_uuid())",
      [ann, goal],
    );

    expect(await migrate(query)).toEqual([
      "0036_device",
      "0037_statement",
      "0038_thread_no_permission",
      "0039_thread_subscription",
      "0040_import_budget",
      "0041_long_use_indexes",
      "0042_history_archive",
      "0043_orphan_seen",
      "0044_thread_run",
      "0045_sub_thread",
      "0046_memory_cite_category",
      "0047_note",
      "0048_signal_runs",
      "0049_pass_fill",
      "0050_move_functions",
      "0051_feedback",
      "0052_feedback_pulls",
      "0053_feedback_ready",
      "0054_pass_device_key",
      "0055_feedback_deploy",
      "0056_app_comment_fixed_in_version",
      "0057_note_trash",
      "0058_app_comment_fix_history",
      "0059_browser_saved",
      "0060_note_save_receipt",
      "0061_passkey_vault",
      "0062_run_checkpoint",
      "0063_apns_device",
      "0064_passkey_device_name",
    ]);
    expect(await query("select person_id, scope, target, version from environment")).toEqual([
      { person_id: ann, scope: goal, target: "cloud", version: 1 },
    ]);
  });

  it("0038 deletes the old permission rows and keeps the other rows", async () => {
    const query = database();

    await applyFirst(
      query,
      migrations.findIndex((entry) => entry.name === "0038_thread_no_permission"),
    );
    await query("insert into person (id, email) values ($1, 'ann@example.com')", [ann]);
    await insertRow(query, ann, 1, row);
    await query("insert into thread (person_id, seq, id, kind, body) values ($1, 2, $2, $3, $4)", [
      ann,
      other,
      "permission",
      { scope: goal, kind: "run", level: "never", by: "person" },
    ]);

    expect(await migrate(query)).toEqual([
      "0038_thread_no_permission",
      "0039_thread_subscription",
      "0040_import_budget",
      "0041_long_use_indexes",
      "0042_history_archive",
      "0043_orphan_seen",
      "0044_thread_run",
      "0045_sub_thread",
      "0046_memory_cite_category",
      "0047_note",
      "0048_signal_runs",
      "0049_pass_fill",
      "0050_move_functions",
      "0051_feedback",
      "0052_feedback_pulls",
      "0053_feedback_ready",
      "0054_pass_device_key",
      "0055_feedback_deploy",
      "0056_app_comment_fixed_in_version",
      "0057_note_trash",
      "0058_app_comment_fix_history",
      "0059_browser_saved",
      "0060_note_save_receipt",
      "0061_passkey_vault",
      "0062_run_checkpoint",
      "0063_apns_device",
      "0064_passkey_device_name",
    ]);
    expect(await query("select seq::int as seq, kind from thread")).toEqual([
      { seq: 1, kind: "input" },
    ]);
  });

  it("0042 reapplies cleanly and rejects cross-person membership", async () => {
    const query = await withPeople();

    await query("delete from migration where name = '0042_history_archive'");

    expect(await migrate(query)).toEqual(["0042_history_archive"]);

    await query(
      "insert into history_archive (person_id, epoch, id, at_ms, kind) values ($1, 1, 'h1', 1, 'fold')",
      [ann],
    );
    await query(
      "insert into history_member (person_id, epoch, id, ordinal, entry_id) values ($1, 1, 'h1', 0, 'e1')",
      [ann],
    );

    await expect(
      query(
        "insert into history_member (person_id, epoch, id, ordinal, entry_id) values ($1, 1, 'h1', 0, 'e1')",
        [bob],
      ),
    ).rejects.toThrow(/foreign key/);
  });

  it("0045 creates sub_thread and sub_agent_run with check constraints, FKs and partial indexes", async () => {
    const query = await withPeople();

    await query(
      "insert into sub_thread (person_id, id, title, revision) values ($1, $2, 'Research', gen_random_uuid())",
      [ann, goal],
    );
    await expect(
      query(
        "insert into sub_thread (person_id, id, title, kind, revision) values ($1, $2, 'Bad', 'other', gen_random_uuid())",
        [ann, child],
      ),
    ).rejects.toThrow(/sub_thread_kind_known/);
    await expect(
      query(
        "insert into sub_thread (person_id, id, title, state, revision) values ($1, $2, 'Bad', 'deleted', gen_random_uuid())",
        [ann, child],
      ),
    ).rejects.toThrow(/sub_thread_state_known/);

    await query(
      "insert into thread (person_id, seq, id, kind, sub_thread_id, body) values ($1, 1, $2, 'input', $3, '{}')",
      [ann, row, goal],
    );
    await expect(
      query(
        "insert into thread (person_id, seq, id, kind, sub_thread_id, body) values ($1, 1, $2, 'input', $3, '{}')",
        [bob, row, goal],
      ),
    ).rejects.toThrow(/thread_sub_thread_fk/);

    await query(
      "insert into sub_agent_run (person_id, id, parent_sub_thread_id, title, prompt, status) values ($1, $2, $3, 'Run', 'Check', 'running')",
      [ann, other, goal],
    );
    await expect(
      query(
        "insert into sub_agent_run (person_id, id, parent_sub_thread_id, title, prompt, status) values ($1, $2, $3, 'Run', 'Check', 'unknown')",
        [ann, child, goal],
      ),
    ).rejects.toThrow(/sub_agent_run_status_known/);
    await expect(
      query(
        "insert into sub_agent_run (person_id, id, parent_sub_thread_id, title, prompt, status) values ($1, $2, $3, 'Run', 'Check', 'running')",
        [bob, other, goal],
      ),
    ).rejects.toThrow(/sub_agent_run_person_id_parent_sub_thread_id_fkey/);

    await query("delete from migration where name = '0045_sub_thread'");
    expect(await migrate(query)).toEqual(["0045_sub_thread"]);

    expect(
      await query<{ indexname: string }>(
        `select indexname from pg_indexes
         where indexname in (
           'sub_thread_list', 'sub_thread_tab_group', 'thread_sub_thread', 'thread_main_seq',
           'sub_agent_run_parent', 'sub_agent_run_signal', 'sub_agent_run_live'
         )
         order by indexname`,
      ),
    ).toEqual([
      { indexname: "sub_agent_run_live" },
      { indexname: "sub_agent_run_parent" },
      { indexname: "sub_agent_run_signal" },
      { indexname: "sub_thread_list" },
      { indexname: "sub_thread_tab_group" },
      { indexname: "thread_main_seq" },
      { indexname: "thread_sub_thread" },
    ]);
  });

  it("0046 adds memory.cite and memory.category and can run again", async () => {
    const query = await withPeople();

    const insertMemory = (id: string, category: string | null) =>
      query(
        `insert into memory (person_id, id, read, title, source, scope_by, read_by, state, seq, category)
         values ($1, $2, 'search', 'Title', 'person', 'person', 'person', 'live', 1, $3)`,
        [ann, id, category],
      );

    await insertRow(query, ann, 1, row);
    await insertMemory(goal, null);
    await insertMemory(child, "work-rule");
    await expect(insertMemory(other, "other")).rejects.toThrow(/memory_category_known/);

    await query("delete from migration where name = '0046_memory_cite_category'");
    expect(await migrate(query)).toEqual(["0046_memory_cite_category"]);

    expect(await query("select id, cite, category from memory order by id")).toEqual([
      { id: goal, cite: true, category: null },
      { id: child, cite: true, category: "work-rule" },
    ]);
    await expect(insertMemory(other, "other")).rejects.toThrow(/memory_category_known/);
  });

  it("0047 creates note and note_change with the access check, a cascading FK and can run again", async () => {
    const query = await withPeople();

    const insertNote = (person: string, id: string, access?: string) =>
      query(
        access === undefined
          ? "insert into note (person_id, id, title, preview, body, revision) values ($1, $2, 'T', 'P', 'B', gen_random_uuid())"
          : "insert into note (person_id, id, title, preview, body, access, revision) values ($1, $2, 'T', 'P', 'B', $3, gen_random_uuid())",
        access === undefined ? [person, id] : [person, id, access],
      );

    const insertChange = (person: string, id: string, noteId: string) =>
      query(
        "insert into note_change (person_id, id, note_id, title_before, body_before) values ($1, $2, $3, 'T', 'B')",
        [person, id, noteId],
      );

    await insertNote(ann, goal);
    await insertNote(ann, child, "write");
    await expect(insertNote(ann, other, "public")).rejects.toThrow(/note_access_known/);
    expect(await query("select pinned, access from note where id = $1", [goal])).toEqual([
      { pinned: false, access: "private" },
    ]);

    await insertChange(ann, row, goal);
    await insertChange(ann, other, child);
    await expect(insertChange(bob, row, goal)).rejects.toThrow(
      /note_change_person_id_note_id_fkey/,
    );
    await query("delete from note where person_id = $1 and id = $2", [ann, goal]);
    expect(await query("select id from note_change")).toEqual([{ id: other }]);

    await query("delete from migration where name = '0047_note'");
    expect(await migrate(query)).toEqual(["0047_note"]);

    expect(
      await query<{ indexdef: string }>(
        "select indexdef from pg_indexes where indexname in ('note_list', 'note_change_note') order by indexname",
      ),
    ).toEqual([
      {
        indexdef:
          "CREATE INDEX note_change_note ON public.note_change USING btree (person_id, note_id, made_at DESC)",
      },
      {
        indexdef:
          "CREATE INDEX note_list ON public.note USING btree (person_id, pinned DESC, updated_at DESC, id)",
      },
    ]);
    await expect(insertNote(ann, other, "public")).rejects.toThrow(/note_access_known/);
  });

  it("0048 adds signal modes with defaults, creates signal_runs with its checks and can run again", async () => {
    const query = database();

    await applyFirst(
      query,
      migrations.findIndex((entry) => entry.name === "0048_signal_runs"),
    );
    await query("insert into person (id, email) values ($1, 'ann@example.com')", [ann]);
    await query(
      `insert into signal (person_id, id, kind, title, summary, instruction, spec, scope, state, revision)
       values ($1, $2, 'time', 'T', 'S', 'I', '{"kind":"time"}', 'none', 'on', gen_random_uuid())`,
      [ann, goal],
    );
    expect(await migrate(query)).toEqual([
      "0048_signal_runs",
      "0049_pass_fill",
      "0050_move_functions",
      "0051_feedback",
      "0052_feedback_pulls",
      "0053_feedback_ready",
      "0054_pass_device_key",
      "0055_feedback_deploy",
      "0056_app_comment_fixed_in_version",
      "0057_note_trash",
      "0058_app_comment_fix_history",
      "0059_browser_saved",
      "0060_note_save_receipt",
      "0061_passkey_vault",
      "0062_run_checkpoint",
      "0063_apns_device",
      "0064_passkey_device_name",
    ]);
    expect(await query("select execution_mode, permission_mode from signal")).toEqual([
      { execution_mode: "sub_agent", permission_mode: "auto" },
    ]);
    await expect(
      query("update signal set execution_mode = 'thread' where id = $1", [goal]),
    ).rejects.toThrow(/signal_execution_mode_known/);
    await expect(
      query("update signal set permission_mode = 'never' where id = $1", [goal]),
    ).rejects.toThrow(/signal_permission_mode_known/);

    const insertRun = (id: string, signalId: string, fields = "", values = "") =>
      query(
        `insert into signal_runs (person_id, id, signal_id, execution_mode, status, trigger_cause${fields})
         values ($1, $2, $3, 'sub_thread', 'running', 'time'${values})`,
        [ann, id, signalId],
      );

    await insertRun(row, goal);
    expect(
      await query("select fire_count, actions, summary, error from signal_runs where id = $1", [
        row,
      ]),
    ).toEqual([{ fire_count: 1, actions: 0, summary: null, error: null }]);
    await expect(insertRun(other, child)).rejects.toThrow(/signal_runs_person_id_signal_id_fkey/);
    await expect(insertRun(other, goal, ", fire_count", ", 0")).rejects.toThrow(
      /signal_runs_fire_count_positive/,
    );
    await expect(insertRun(other, goal, ", actions", ", -1")).rejects.toThrow(
      /signal_runs_actions_non_negative/,
    );
    await expect(
      query(
        `insert into signal_runs (person_id, id, signal_id, execution_mode, status, trigger_cause)
         values ($1, $2, $3, 'sub_agent', 'done', 'time')`,
        [ann, other, goal],
      ),
    ).rejects.toThrow(/signal_runs_status_known/);
    await expect(
      query(
        `insert into signal_runs (person_id, id, signal_id, execution_mode, status, trigger_cause)
         values ($1, $2, $3, 'sub_agent', 'ok', 'cron')`,
        [ann, other, goal],
      ),
    ).rejects.toThrow(/signal_runs_trigger_cause_known/);

    await query("delete from migration where name = '0048_signal_runs'");
    expect(await migrate(query)).toEqual(["0048_signal_runs"]);

    expect(
      await query<{ indexdef: string }>(
        "select indexdef from pg_indexes where indexname in ('signal_runs_by_signal', 'signal_runs_running') order by indexname",
      ),
    ).toEqual([
      {
        indexdef:
          "CREATE INDEX signal_runs_by_signal ON public.signal_runs USING btree (person_id, signal_id, started_at DESC, id DESC)",
      },
      {
        indexdef:
          "CREATE INDEX signal_runs_running ON public.signal_runs USING btree (person_id, started_at DESC) WHERE (status = 'running'::text)",
      },
    ]);
    expect(await query("select id from signal_runs")).toEqual([{ id: row }]);
    await expect(
      query("update signal set execution_mode = 'thread' where id = $1", [goal]),
    ).rejects.toThrow(/signal_execution_mode_known/);
  });

  it("0049 gives an existing Pass item self_only, accepts fill uses and grants and can run again", async () => {
    const query = database();

    await applyFirst(
      query,
      migrations.findIndex((entry) => entry.name === "0049_pass_fill"),
    );
    await query("insert into person (id, email) values ($1, 'ann@example.com')", [ann]);
    await query(
      `insert into pass_item (person_id, id, revision, key_id, iv, card, name_key)
       values ($1, $2, 1, 'k1', '\\x00', '\\x01', '\\x01')`,
      [ann, row],
    );
    expect(await migrate(query)).toEqual([
      "0049_pass_fill",
      "0050_move_functions",
      "0051_feedback",
      "0052_feedback_pulls",
      "0053_feedback_ready",
      "0054_pass_device_key",
      "0055_feedback_deploy",
      "0056_app_comment_fixed_in_version",
      "0057_note_trash",
      "0058_app_comment_fix_history",
      "0059_browser_saved",
      "0060_note_save_receipt",
      "0061_passkey_vault",
      "0062_run_checkpoint",
      "0063_apns_device",
      "0064_passkey_device_name",
    ]);
    expect(await query("select ai_login_policy from pass_item")).toEqual([
      { ai_login_policy: "self_only" },
    ]);

    const setPolicy = (policy: string) =>
      query("update pass_item set ai_login_policy = $1 where id = $2", [policy, row]);

    const use = (kind: string) =>
      query(
        `insert into pass_use (person_id, goal_id, action_id, item_id, revision, field, kind, arguments)
         values ($1, $2, gen_random_uuid(), $3, 1, 'password', $4, '{}')`,
        [ann, goal, row, kind],
      );

    const grant = (kind: string) =>
      query(
        `insert into pass_grant (person_id, goal_id, item_id, revision, field, kind, recipient)
         values ($1, $2, $3, 1, 'password', $4, '{}')`,
        [ann, goal, row, kind],
      );

    await setPolicy("auto_fill");
    await expect(setPolicy("always")).rejects.toThrow(/pass_item_ai_login_policy_known/);
    await use("fill");
    await expect(use("type")).rejects.toThrow(/pass_use_kind_known/);
    await grant("fill");
    await expect(grant("type")).rejects.toThrow(/pass_grant_kind_known/);

    await query("delete from migration where name = '0049_pass_fill'");
    expect(await migrate(query)).toEqual(["0049_pass_fill"]);

    expect(await query("select ai_login_policy from pass_item")).toEqual([
      { ai_login_policy: "auto_fill" },
    ]);
    await expect(setPolicy("always")).rejects.toThrow(/pass_item_ai_login_policy_known/);
    await expect(use("type")).rejects.toThrow(/pass_use_kind_known/);
    await expect(grant("type")).rejects.toThrow(/pass_grant_kind_known/);
  });
});
