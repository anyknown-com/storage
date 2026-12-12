import type { TableSeal } from "../types";

export const feedbackTables = {
  feedback: {
    person_id: "clear",
    id: "clear",
    text: "sealed",
    screen: "clear",
    version: "clear",
    build: "clear",
    shot_key: "clear",
    state: "clear",
    session_url: "clear",
    branch: "clear",
    commit: "clear",
    suites: "clear",
    summary: "sealed",
    cause: "sealed",
    unsure: "sealed",
    report_hash: "clear",
    made_at: "clear",
    updated_at: "clear",
  },
  mac_release: {
    id: "clear",
    state: "clear",
    requested_at: "clear",
    last_version: "clear",
    commits: "clear",
    polled_at: "clear",
    failure: "clear",
    updated_at: "clear",
  },
} as const satisfies Record<string, TableSeal>;
