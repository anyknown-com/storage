import type { TableSeal } from "../types";

export const browserSavedTables = {
  browser_saved_profile: {
    person_id: "clear",
    id: "clear",
    rev: "clear",
  },
  browser_saved_item: {
    person_id: "clear",
    profile_id: "clear",
    id: "clear",
    kind: "clear",
    parent_id: "clear",
    rank: "clear",
    rev: "clear",
    payload: "sealed",
    deleted_at: "clear",
  },
  browser_saved_op: {
    person_id: "clear",
    profile_id: "clear",
    op_id: "clear",
    request_digest: "sealed",
    rev: "clear",
    result: "clear",
  },
} as const satisfies Record<string, TableSeal>;
