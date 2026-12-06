import type { PassLoginPolicy, SealedBytes } from "../item/types";

export type PassUseKind = "auth" | "provision" | "fill";

export type PassUseState =
  | "proposed"
  | "approved"
  | "sending"
  | "done"
  | "refused"
  | "failed"
  | "unknown";

export type PassUseOutcome = "done" | "refused" | "failed" | "unknown";

export type PassUseWith = { itemId: string; revision: number; field: string };

export type PassUseProposal = {
  personId: string;
  goalId: string;
  actionId: string;
  itemId: string;
  revision: number;
  field: string;
  kind: PassUseKind;
  arguments: Record<string, unknown>;
  with?: PassUseWith;
};

export type PassUse = Omit<PassUseProposal, "with"> & {
  state: PassUseState;
  with: PassUseWith | null;
  createdAt: Date;
  endedAt: Date | null;
  outcome: unknown;
};

export type PassUseClaimed = { revision: number; card: SealedBytes; value: SealedBytes };

export type PassUseClaim = { use: PassUse; item: PassUseClaimed; with?: PassUseClaimed };

export type PassUseRefusal =
  | { refused: "not-approved" | "stale" | "closed" }
  | { refused: "not-open"; state: PassUseState };

export type ClaimRow = PassUse & {
  refused: "not-open" | "stale" | "not-approved" | null;
  priorState: PassUseState;
  role: "item" | "with" | null;
  claimedRevision: number;
  aiLoginPolicy: PassLoginPolicy;
  cardKeyId: string;
  cardIv: Uint8Array;
  card: Uint8Array;
  valueKeyId: string;
  valueIv: Uint8Array;
  sealed: Uint8Array;
};
