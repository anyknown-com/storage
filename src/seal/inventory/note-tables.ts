import type { TableSeal } from "../types";

export const noteTables = {
  note: {
    person_id: "clear",
    id: "clear",
    title: "sealed",
    preview: "sealed",
    body: "sealed",
    tag: "sealed",
    pinned: "clear",
    access: "clear",
    ai_edited_at: "clear",
    ai_seq: "clear",
    revision: "clear",
    created_at: "clear",
    updated_at: "clear",
    trashed_at: "clear",
  },
  note_change: {
    person_id: "clear",
    id: "clear",
    note_id: "clear",
    seq: "clear",
    title_before: "sealed",
    body_before: "sealed",
    made_at: "clear",
  },
  note_save_receipt: {
    person_id: "clear",
    note_id: "clear",
    operation_id: "clear",
    base_rev: "clear",
    result_rev: "clear",
    request_seal: "sealed",
    made_at: "clear",
  },
} as const satisfies Record<string, TableSeal>;
