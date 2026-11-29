import type { TableOwnership } from "./types";

export const ownershipInventory = {
  account: [{ kind: "parent", column: "userId", table: "user", referencedColumn: "id" }],
  app: [{ kind: "person-id", column: "person_id" }],
  app_comment: [
    { kind: "parent", column: "app_id", table: "app", referencedColumn: "id" },
    { kind: "person-id", column: "author" },
  ],
  app_receipt: [
    { kind: "person-id", column: "person_id" },
    { kind: "parent", column: "app_id", table: "app", referencedColumn: "id" },
  ],
  app_slug_hold: [{ kind: "person-id", column: "person_id" }],
  app_version: [{ kind: "parent", column: "app_id", table: "app", referencedColumn: "id" }],
  app_viewer: [
    { kind: "parent", column: "app_id", table: "app", referencedColumn: "id" },
    { kind: "person-email", column: "email" },
  ],
  connection: [{ kind: "person-id", column: "person_id" }],
  device: [{ kind: "person-id", column: "person_id" }],
  environment: [{ kind: "person-id", column: "person_id" }],
  file: [{ kind: "person-id", column: "person_id" }],
  item: [{ kind: "person-id", column: "person_id" }],
  memory: [{ kind: "person-id", column: "person_id" }],
  memory_file: [{ kind: "person-id", column: "person_id" }],
  pass_grant: [{ kind: "person-cascade", column: "person_id" }],
  pass_item: [{ kind: "person-cascade", column: "person_id" }],
  pass_use: [{ kind: "person-cascade", column: "person_id" }],
  pass_value: [{ kind: "person-cascade", column: "person_id" }],
  pending_bytes: [{ kind: "person-id", column: "person_id" }],
  person: [{ kind: "person-id", column: "id" }],
  person_key: [{ kind: "person-id", column: "person_id" }],
  purge_job: [{ kind: "person-id", column: "person_id" }],
  push_subscription: [{ kind: "person-id", column: "person_id" }],
  search_snapshot: [{ kind: "person-cascade", column: "person_id" }],
  session: [{ kind: "parent", column: "userId", table: "user", referencedColumn: "id" }],
  setting: [{ kind: "person-id", column: "person_id" }],
  signal: [{ kind: "person-id", column: "person_id" }],
  statement: [{ kind: "person-id", column: "person_id" }],
  thread: [{ kind: "person-id", column: "person_id" }],
  // Match the person ID as text so the shared 'platform' row is left intact.
  usage: [{ kind: "person-id", column: "owner" }],
  user: [
    { kind: "auth-user-id", column: "id" },
    { kind: "person-email", column: "email" },
  ],
  verification: [
    { kind: "email-otp", column: "identifier", format: "<type>-otp-<email>" },
    { kind: "session-token", column: "value", identifierPrefix: "one-time-token:" },
  ],
  voice_use: [{ kind: "person-id", column: "person_id" }],
  workspace: [{ kind: "person-id", column: "person_id" }],
} as const satisfies Record<string, TableOwnership>;
