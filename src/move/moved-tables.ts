export const movedTables = [
  "thread",
  "item",
  "thread_item",
  "file",
  "memory",
  "memory_file",
  "setting",
  "signal",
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
] as const;

export type MovedTable = (typeof movedTables)[number];

export type MovedCounts = Record<MovedTable, number>;
