export type OwnershipRule =
  | { kind: "person-id" | "person-email" | "auth-user-id"; column: string }
  | { kind: "parent"; column: string; table: string; referencedColumn: string }
  | { kind: "email-otp"; column: string; format: "<type>-otp-<email>" }
  | { kind: "session-token"; column: string; identifierPrefix: string };

export type TableOwnership = readonly [OwnershipRule, ...OwnershipRule[]];
