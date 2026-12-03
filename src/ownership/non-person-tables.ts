export const nonPersonTables = {
  app_report:
    "Global moderation intake; optional contact email and IP hash are not account ownership keys.",
  migration: "Tracks applied schema migrations for the whole database.",
  orphan_seen: "Bucket keys no row names, parked before the sweep deletes them; no person data.",
  sweep_state: "Checkpoints of the bucket scan; holds a listing cursor, no person data.",
} as const;
