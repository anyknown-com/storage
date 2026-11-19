export type SealedBytes = { keyId: string; iv: Uint8Array; sealed: Uint8Array };

export type PassValue = { field: string; value: SealedBytes };

export type NewPassItem = {
  personId: string;
  itemId: string;
  nameKey: Uint8Array;
  card: SealedBytes;
  values: PassValue[];
};

export type PassItemChange = NewPassItem & { fromRevision: number };

export type StoredPassItem = {
  itemId: string;
  revision: number;
  card: SealedBytes;
  usedAt: Date | null;
};

export type PassItemRow = Omit<StoredPassItem, "card"> & SealedBytes;
