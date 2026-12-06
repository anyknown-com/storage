import type { PassUseKind } from "../use/types";

export type PassGrantKey = {
  personId: string;
  goalId: string;
  itemId: string;
  revision: number;
  field: string;
  kind: PassUseKind;
  recipient: unknown;
};

export type PassGrant = Omit<PassGrantKey, "personId"> & {
  id: string;
  unresolved: boolean;
  createdAt: Date;
  useCount: number;
  lastUsedAt: Date | null;
};
