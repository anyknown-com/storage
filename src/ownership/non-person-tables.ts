export const nonPersonTables = {
  app_report:
    "Global moderation intake; optional contact email and IP hash are not account ownership keys.",
  mac_release:
    "The one Mac release row: the last released version and the commits since; no person data.",
  migration: "Tracks applied schema migrations for the whole database.",
  orphan_seen: "Bucket keys no row names, parked before the sweep deletes them; no person data.",
  server_deploy:
    "The one server deploy row: the deployed commit and the commits since; no person data.",
  sweep_state: "Checkpoints of the bucket scan; holds a listing cursor, no person data.",
} as const;
