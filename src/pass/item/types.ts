export type SealedBytes = { keyId: string; iv: Uint8Array; sealed: Uint8Array };

export type PassValue = { field: string; value: SealedBytes };

export type PassLoginPolicy = "self_only" | "ask" | "auto_fill";

export type NewPassItem = {
  personId: string;
  itemId: string;
  nameKey: Uint8Array;
  card: SealedBytes;
  values: PassValue[];
  aiLoginPolicy?: PassLoginPolicy;
};

export type PassItemChange = NewPassItem & { fromRevision: number };

export type StoredPassItem = {
  itemId: string;
  revision: number;
  card: SealedBytes;
  aiLoginPolicy: PassLoginPolicy;
  usedAt: Date | null;
};

export type PassItemRow = Omit<StoredPassItem, "card"> & SealedBytes;
