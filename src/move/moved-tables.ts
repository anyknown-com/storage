export const movedTables = [
  "sub_thread",
  "sub_agent_run",
  "thread",
  "item",
  "thread_item",
  "file",
  "memory",
  "memory_file",
  "setting",
  "statement",
  "signal",
  "signal_runs",
  "workspace",
  "usage",
  "voice_use",
  "connection",
  "app",
  "app_version",
  "app_comment",
  "app_receipt",
  "app_viewer",
  "search_snapshot",
  "thread_subscription",
  "history_archive",
  "history_member",
  "note",
  "note_change",
  "note_save_receipt",
  "browser_saved_profile",
  "browser_saved_item",
  "browser_saved_op",
] as const;

export const movedPassTables = ["pass_item", "pass_value", "pass_grant", "pass_use"] as const;

export const countedTables = [...movedTables, ...movedPassTables] as const;

export type MovedTable = (typeof movedTables)[number];

export type MovedPassTable = (typeof movedPassTables)[number];

export type CountedTable = (typeof countedTables)[number];

export type MovedCounts = Record<CountedTable, number>;
