export type SearchEpochs = { purgeEpoch: number; searchEpoch: string };

export type ExportGate = SearchEpochs & { open: boolean };

export type SearchCounts = {
  personId: string;
  toSeq: number;
  fingerprint: string;
  searchEpoch: string;
  units: number;
  rows: number;
};

export type NewSearchSnapshot = SearchCounts & { key: string; size: number };

export type SearchOver = SearchCounts & { purgeEpoch: number };

export type SearchSnapshot = { stagedAt: Date } & (
  | (NewSearchSnapshot & { state: "live"; purgeEpoch: null })
  | (SearchOver & { state: "over"; key: null; size: null })
);

export type SnapshotKey = { personId: string; key: string };

export const columns = `person_id as "personId", key, to_seq::float8 as "toSeq", fingerprint,
  search_epoch as "searchEpoch", units::float8 as units, rows, size::float8 as size,
  purge_epoch::int as "purgeEpoch", staged_at as "stagedAt", state`;
