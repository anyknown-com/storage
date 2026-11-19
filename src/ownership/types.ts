export type OwnershipRule =
  | { kind: "person-id" | "person-email" | "auth-user-id"; column: string }
  | { kind: "parent"; column: string; table: string; referencedColumn: string }
  | { kind: "email-otp"; column: string; format: "<type>-otp-<email>" }
  | { kind: "session-token"; column: string; identifierPrefix: string };

export type PersonCascadeRule = { kind: "person-cascade"; column: string };

export type PurgedOwnership = readonly [OwnershipRule, ...OwnershipRule[]];

export type TableOwnership = PurgedOwnership | readonly [PersonCascadeRule];
